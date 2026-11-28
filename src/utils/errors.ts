import axios, { AxiosError } from 'axios';
import { ERROR_MESSAGES } from '../constants';

interface GoogleApiErrorResponse {
    status?: string;
}

export function isAxiosError(error: unknown): error is AxiosError<GoogleApiErrorResponse> {
    return axios.isAxiosError(error);
}

export interface ApiError {
    message: string;
    code?: string;
    details?: unknown;
}

export type AppErrorCode =
    | 'NETWORK'
    | 'TIMEOUT'
    | 'API_KEY_INVALID'
    | 'QUOTA_EXCEEDED'
    | 'INVALID_REQUEST'
    | 'NOT_FOUND'
    | 'SERVER'
    | 'LOCATION_PERMISSION_DENIED'
    | 'LOCATION_UNAVAILABLE'
    | 'GEOCODING_FAILED'
    | 'ROUTE_NOT_FOUND'
    | 'CANCELLED'
    | 'UNKNOWN';

/**
 * An error that carries a machine-readable code and a message that is safe to show
 * to users. Technical details belong in `cause` and in logs, never in `userMessage`.
 */
export class AppError extends Error {
    readonly code: AppErrorCode;
    readonly userMessage: string;
    readonly cause?: unknown;

    constructor(code: AppErrorCode, userMessage: string, options?: { cause?: unknown }) {
        super(userMessage);
        this.name = 'AppError';
        this.code = code;
        this.userMessage = userMessage;
        this.cause = options?.cause;
    }
}

export function isAppError(error: unknown): error is AppError {
    return error instanceof AppError;
}

const KNOWN_ERROR_MESSAGES: ReadonlySet<string> = new Set(Object.values(ERROR_MESSAGES));

/** Returns a message that is safe to display: an AppError's user message, a known message, or the fallback. */
export function toUserMessage(error: unknown, fallback: string): string {
    if (isAppError(error)) {
        return error.userMessage;
    }
    if (error instanceof Error && isKnownErrorMessage(error.message)) {
        return error.message;
    }
    return fallback;
}

/** True when the error means the operation was deliberately cancelled (not a failure to report). */
export function isCancellation(error: unknown): boolean {
    if (isAppError(error)) {
        return error.code === 'CANCELLED';
    }
    if (axios.isCancel(error)) {
        return true;
    }
    return error instanceof Error && error.name === 'AbortError';
}

export function getErrorMessage(error: unknown, fallbackMessage: string): string {
    if (error instanceof Error) {
        return error.message;
    }
    return fallbackMessage;
}

export function isKnownErrorMessage(message: string): boolean {
    return KNOWN_ERROR_MESSAGES.has(message);
}

export function createApiError(message: string, code?: string, details?: unknown): ApiError {
    return { message, code, details };
}

export function handleAxiosError(error: unknown): string {
    if (isAxiosError(error)) {
        // Handle Google API status codes
        if (error.response?.data?.status) {
            switch (error.response.data.status) {
                case 'OVER_QUERY_LIMIT':
                    return ERROR_MESSAGES.API_QUOTA_EXCEEDED;
                case 'REQUEST_DENIED':
                    return ERROR_MESSAGES.API_KEY_INVALID;
                case 'INVALID_REQUEST':
                    return ERROR_MESSAGES.GEOCODING_FAILED;
            }
        }

        // Handle HTTP status codes
        const httpStatus = error.response?.status;
        if (httpStatus) {
            if (httpStatus === 408) {
                return ERROR_MESSAGES.NETWORK_ERROR;
            }
            if (httpStatus === 429) {
                return ERROR_MESSAGES.API_QUOTA_EXCEEDED;
            }
            if (httpStatus >= 500) {
                return ERROR_MESSAGES.SERVER_ERROR;
            }
        }

        // Handle timeout errors
        if (error.code === 'ECONNABORTED') {
            return ERROR_MESSAGES.NETWORK_ERROR;
        }

        // Handle network errors (no response received)
        if (!error.response && error.request) {
            return ERROR_MESSAGES.NETWORK_ERROR;
        }
    }

    return getErrorMessage(error, ERROR_MESSAGES.NETWORK_ERROR);
}
