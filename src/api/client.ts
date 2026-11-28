import axios, { AxiosInstance, AxiosResponse } from 'axios';
import { GOOGLE_MAPS_API_KEY } from '@env';

import { logger } from '../utils/logger';
import { AppError } from '../utils/errors';
import { TtlCache } from './cache';
import {
    appErrorFromFailure,
    appErrorFromLegacyStatus,
    createAppError,
    getApiStatusFromBody,
    throwIfAborted,
} from './apiErrors';

/** Runtime check that narrows an API response to its expected shape. */
export type ResponseGuard<T> = (data: unknown) => data is T;

export type QueryParams = Record<string, string | number | boolean | undefined>;

export interface RequestOptions {
    cacheTTL?: number;
    signal?: AbortSignal;
}

export interface PlacesRequestOptions extends RequestOptions {
    /** Value of the required `X-Goog-FieldMask` header; also decides the billing tier. */
    fieldMask: string;
}

export interface GoogleMapsClient {
    get<T>(endpoint: string, params: QueryParams, guard: ResponseGuard<T>, options?: RequestOptions): Promise<T>;
    clearCache(): void;
}

export interface PlacesClient {
    get<T>(path: string, params: QueryParams, guard: ResponseGuard<T>, options: PlacesRequestOptions): Promise<T>;
    post<T>(path: string, body: object, guard: ResponseGuard<T>, options: PlacesRequestOptions): Promise<T>;
    clearCache(): void;
}

const LEGACY_BASE_URL = 'https://maps.googleapis.com/maps/api';
const PLACES_BASE_URL = 'https://places.googleapis.com/v1';
const REQUEST_TIMEOUT_MS = 15000;
const DEFAULT_CACHE_TTL = 5 * 60 * 1000;

export const createLegacyHttp = (apiKey: string): AxiosInstance =>
    axios.create({ baseURL: LEGACY_BASE_URL, timeout: REQUEST_TIMEOUT_MS, params: { key: apiKey } });

export const createPlacesHttp = (apiKey: string): AxiosInstance =>
    axios.create({
        baseURL: PLACES_BASE_URL,
        timeout: REQUEST_TIMEOUT_MS,
        headers: { 'X-Goog-Api-Key': apiKey, 'Content-Type': 'application/json' },
    });

const serializeParams = (params: QueryParams): string =>
    Object.keys(params)
        .filter((key) => params[key] !== undefined)
        .sort()
        .map((key) => `${key}=${String(params[key])}`)
        .join('&');

/** Logs only the method, path and status codes: never params, headers or the raw error (they hold the key). */
const logFailure = (method: string, path: string, appError: AppError, detail: string | null): void => {
    if (appError.code === 'CANCELLED') {
        return;
    }
    logger.error(`Google API ${method} ${path} failed: ${appError.code}${detail ? ` (${detail})` : ''}`);
};

const describeTransportFailure = (error: unknown): string | null => {
    if (!axios.isAxiosError(error) || !error.response) {
        return null;
    }
    const apiStatus = getApiStatusFromBody(error.response.data);
    return [`HTTP ${error.response.status}`, apiStatus].filter(Boolean).join(' ');
};

async function send(method: string, path: string, call: () => Promise<AxiosResponse<unknown>>): Promise<unknown> {
    try {
        const response = await call();
        return response.data;
    } catch (error) {
        const appError = appErrorFromFailure(error);
        logFailure(method, path, appError, describeTransportFailure(error));
        throw appError;
    }
}

function validate<T>(method: string, path: string, data: unknown, guard: ResponseGuard<T>): T {
    if (!guard(data)) {
        const appError = createAppError('SERVER');
        logFailure(method, path, appError, 'unexpected response shape');
        throw appError;
    }
    return data;
}

const getLegacyStatus = (data: unknown): string | null =>
    typeof data === 'object' && data !== null && 'status' in data && typeof data.status === 'string'
        ? data.status
        : null;

/** Client for the legacy maps.googleapis.com web services (Geocoding, Directions, Distance Matrix). */
export function createGoogleMapsClient(http: AxiosInstance, cache = new TtlCache<unknown>()): GoogleMapsClient {
    return {
        async get<T>(endpoint: string, params: QueryParams, guard: ResponseGuard<T>, options: RequestOptions = {}) {
            const { cacheTTL = DEFAULT_CACHE_TTL, signal } = options;
            throwIfAborted(signal);

            const cacheKey = `GET ${endpoint}?${serializeParams(params)}`;
            const cached = cache.get(cacheKey);
            if (guard(cached)) {
                return cached;
            }

            const data = await send('GET', endpoint, () => http.get<unknown>(endpoint, { params, signal }));
            const status = getLegacyStatus(data);
            const statusError = status === null ? createAppError('SERVER') : appErrorFromLegacyStatus(status);
            if (statusError) {
                logFailure('GET', endpoint, statusError, status ?? 'missing status');
                throw statusError;
            }

            const valid = validate('GET', endpoint, data, guard);
            cache.set(cacheKey, valid, cacheTTL);
            return valid;
        },
        clearCache: () => cache.clear(),
    };
}

/** Client for Places API (New) on places.googleapis.com. */
export function createPlacesClient(http: AxiosInstance, cache = new TtlCache<unknown>()): PlacesClient {
    async function execute<T>(
        method: 'GET' | 'POST',
        path: string,
        requestKey: string,
        call: (headers: Record<string, string>, signal?: AbortSignal) => Promise<AxiosResponse<unknown>>,
        guard: ResponseGuard<T>,
        options: PlacesRequestOptions
    ): Promise<T> {
        const { fieldMask, cacheTTL = DEFAULT_CACHE_TTL, signal } = options;
        throwIfAborted(signal);

        const cacheKey = `${method} ${path} [${fieldMask}] ${requestKey}`;
        const cached = cache.get(cacheKey);
        if (guard(cached)) {
            return cached;
        }

        const data = await send(method, path, () => call({ 'X-Goog-FieldMask': fieldMask }, signal));
        const valid = validate(method, path, data, guard);
        cache.set(cacheKey, valid, cacheTTL);
        return valid;
    }

    return {
        get: (path, params, guard, options) =>
            execute('GET', path, serializeParams(params), (headers, signal) =>
                http.get<unknown>(path, { params, headers, signal }), guard, options),
        post: (path, body, guard, options) =>
            execute('POST', path, JSON.stringify(body), (headers, signal) =>
                http.post<unknown>(path, body, { headers, signal }), guard, options),
        clearCache: () => cache.clear(),
    };
}

export const googleMapsClient = createGoogleMapsClient(createLegacyHttp(GOOGLE_MAPS_API_KEY));
export const placesClient = createPlacesClient(createPlacesHttp(GOOGLE_MAPS_API_KEY));

export const ENDPOINTS = {
    geocode: '/geocode/json',
    directions: '/directions/json',
    distanceMatrix: '/distancematrix/json',
    placesNearby: '/place/nearbysearch/json',
    placesAutocomplete: '/place/autocomplete/json',
    placeDetails: '/place/details/json',
} as const;

export const PLACES_PATHS = {
    autocomplete: '/places:autocomplete',
    searchNearby: '/places:searchNearby',
    place: (placeId: string) => `/places/${encodeURIComponent(placeId)}`,
} as const;

export const CACHE_TTL = {
    GEOCODE: 24 * 60 * 60 * 1000,
    DIRECTIONS: 5 * 60 * 1000,
    DISTANCE_MATRIX: 5 * 60 * 1000,
    PLACES_NEARBY: 10 * 60 * 1000,
    PLACES_AUTOCOMPLETE: 60 * 1000,
    PLACE_DETAILS: 30 * 60 * 1000,
} as const;
