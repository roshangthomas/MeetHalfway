import { isAxiosError } from 'axios';
import { ERROR_MESSAGES } from '../constants/messages';
import { AppError, AppErrorCode, isAppError, isCancellation } from '../utils/errors';

const USER_MESSAGE_FOR_CODE: Record<AppErrorCode, string> = {
    NETWORK: ERROR_MESSAGES.NETWORK_ERROR,
    TIMEOUT: ERROR_MESSAGES.REQUEST_TIMEOUT,
    API_KEY_INVALID: ERROR_MESSAGES.API_KEY_INVALID,
    QUOTA_EXCEEDED: ERROR_MESSAGES.API_QUOTA_EXCEEDED,
    INVALID_REQUEST: ERROR_MESSAGES.INVALID_REQUEST,
    NOT_FOUND: ERROR_MESSAGES.PARTNER_LOCATION_INVALID,
    SERVER: ERROR_MESSAGES.SERVER_ERROR,
    LOCATION_PERMISSION_DENIED: ERROR_MESSAGES.LOCATION_PERMISSION_DENIED,
    LOCATION_UNAVAILABLE: ERROR_MESSAGES.USER_LOCATION_UNAVAILABLE,
    GEOCODING_FAILED: ERROR_MESSAGES.GEOCODING_FAILED,
    ROUTE_NOT_FOUND: ERROR_MESSAGES.ROUTE_NOT_FOUND,
    CANCELLED: ERROR_MESSAGES.SEARCH_CANCELLED,
    UNKNOWN: ERROR_MESSAGES.UNKNOWN_ERROR,
};

/** Builds an AppError whose user message is the standard one for `code`. */
export const createAppError = (code: AppErrorCode, cause?: unknown): AppError =>
    new AppError(code, USER_MESSAGE_FOR_CODE[code], cause === undefined ? undefined : { cause });

/** Legacy (maps.googleapis.com) web services report failures in a top-level `status` field. */
const LEGACY_STATUS_CODES: Record<string, AppErrorCode> = {
    REQUEST_DENIED: 'API_KEY_INVALID',
    OVER_DAILY_LIMIT: 'API_KEY_INVALID',
    OVER_QUERY_LIMIT: 'QUOTA_EXCEEDED',
    INVALID_REQUEST: 'INVALID_REQUEST',
    MAX_ELEMENTS_EXCEEDED: 'INVALID_REQUEST',
    MAX_DIMENSIONS_EXCEEDED: 'INVALID_REQUEST',
    MAX_WAYPOINTS_EXCEEDED: 'INVALID_REQUEST',
    MAX_ROUTE_LENGTH_EXCEEDED: 'INVALID_REQUEST',
    NOT_FOUND: 'NOT_FOUND',
    UNKNOWN_ERROR: 'SERVER',
};

/** Google API (Places API (New)) error bodies: `{ error: { code, message, status } }`. */
const PLACES_STATUS_CODES: Record<string, AppErrorCode> = {
    PERMISSION_DENIED: 'API_KEY_INVALID',
    UNAUTHENTICATED: 'API_KEY_INVALID',
    RESOURCE_EXHAUSTED: 'QUOTA_EXCEEDED',
    INVALID_ARGUMENT: 'INVALID_REQUEST',
    FAILED_PRECONDITION: 'INVALID_REQUEST',
    OUT_OF_RANGE: 'INVALID_REQUEST',
    NOT_FOUND: 'NOT_FOUND',
    DEADLINE_EXCEEDED: 'TIMEOUT',
    INTERNAL: 'SERVER',
    UNAVAILABLE: 'SERVER',
    UNKNOWN: 'SERVER',
    DATA_LOSS: 'SERVER',
};

const SUCCESS_STATUSES: ReadonlySet<string> = new Set(['OK', 'ZERO_RESULTS']);
const TIMEOUT_AXIOS_CODES: ReadonlySet<string> = new Set(['ECONNABORTED', 'ETIMEDOUT']);
const FATAL_CODES: ReadonlySet<AppErrorCode> = new Set(['CANCELLED', 'API_KEY_INVALID', 'QUOTA_EXCEEDED']);

const isRecord = (value: unknown): value is Record<string, unknown> =>
    typeof value === 'object' && value !== null;

/** Returns null for statuses that carry data (OK / ZERO_RESULTS), otherwise the matching AppError. */
export function appErrorFromLegacyStatus(status: string): AppError | null {
    if (SUCCESS_STATUSES.has(status)) {
        return null;
    }
    return createAppError(LEGACY_STATUS_CODES[status] ?? 'SERVER');
}

function codeFromHttpStatus(httpStatus: number): AppErrorCode {
    if (httpStatus === 401 || httpStatus === 403) return 'API_KEY_INVALID';
    if (httpStatus === 404) return 'NOT_FOUND';
    if (httpStatus === 408) return 'TIMEOUT';
    if (httpStatus === 429) return 'QUOTA_EXCEEDED';
    if (httpStatus >= 500) return 'SERVER';
    return 'INVALID_REQUEST';
}

/** Extracts the API status string (Places `error.status` or legacy `status`) from an error body. */
export function getApiStatusFromBody(body: unknown): string | null {
    if (!isRecord(body)) {
        return null;
    }
    if (isRecord(body.error) && typeof body.error.status === 'string') {
        return body.error.status;
    }
    return typeof body.status === 'string' ? body.status : null;
}

function codeFromResponse(httpStatus: number, body: unknown): AppErrorCode {
    const apiStatus = getApiStatusFromBody(body);
    if (apiStatus) {
        const code = PLACES_STATUS_CODES[apiStatus] ?? LEGACY_STATUS_CODES[apiStatus];
        if (code) {
            return code;
        }
    }
    return codeFromHttpStatus(httpStatus);
}

/**
 * Converts any failure from an HTTP call into an AppError with a user-safe message.
 * The raw error is deliberately not attached: axios errors carry the request config,
 * which includes the API key.
 */
export function appErrorFromFailure(error: unknown): AppError {
    if (isAppError(error)) {
        return error;
    }
    if (isCancellation(error)) {
        return createAppError('CANCELLED');
    }
    if (isAxiosError(error)) {
        if (error.response) {
            return createAppError(codeFromResponse(error.response.status, error.response.data));
        }
        if (error.code && TIMEOUT_AXIOS_CODES.has(error.code)) {
            return createAppError('TIMEOUT');
        }
        return createAppError('NETWORK');
    }
    return createAppError('UNKNOWN', error);
}

/** Throws a CANCELLED AppError when the signal has been aborted. */
export function throwIfAborted(signal?: AbortSignal): void {
    if (signal?.aborted) {
        throw createAppError('CANCELLED');
    }
}

/**
 * Failures that must abort the whole operation instead of degrading (cancellation, a
 * rejected key, exhausted quota): retrying with other inputs cannot succeed.
 */
export function isFatalApiError(error: unknown): boolean {
    if (isCancellation(error)) {
        return true;
    }
    return isAppError(error) && FATAL_CODES.has(error.code);
}
