import { AxiosError, AxiosHeaders, CanceledError, InternalAxiosRequestConfig } from 'axios';
import { ERROR_MESSAGES } from '../../constants';
import { AppError } from '../../utils/errors';
import { appErrorFromFailure, appErrorFromLegacyStatus, isFatalApiError } from '../apiErrors';

const config: InternalAxiosRequestConfig = { headers: new AxiosHeaders() };

const httpError = (status: number, data: unknown): AxiosError =>
    new AxiosError('Request failed', 'ERR_BAD_RESPONSE', config, {}, {
        status,
        statusText: '',
        data,
        headers: {},
        config,
    });

const placesError = (status: number, apiStatus: string) =>
    httpError(status, { error: { code: status, message: 'technical detail', status: apiStatus } });

describe('appErrorFromLegacyStatus', () => {
    it.each(['OK', 'ZERO_RESULTS'])('should return null for %s', (status) => {
        expect(appErrorFromLegacyStatus(status)).toBeNull();
    });

    it.each([
        ['REQUEST_DENIED', 'API_KEY_INVALID', ERROR_MESSAGES.API_KEY_INVALID],
        ['OVER_DAILY_LIMIT', 'API_KEY_INVALID', ERROR_MESSAGES.API_KEY_INVALID],
        ['OVER_QUERY_LIMIT', 'QUOTA_EXCEEDED', ERROR_MESSAGES.API_QUOTA_EXCEEDED],
        ['INVALID_REQUEST', 'INVALID_REQUEST', ERROR_MESSAGES.INVALID_REQUEST],
        ['MAX_ELEMENTS_EXCEEDED', 'INVALID_REQUEST', ERROR_MESSAGES.INVALID_REQUEST],
        ['NOT_FOUND', 'NOT_FOUND', ERROR_MESSAGES.PARTNER_LOCATION_INVALID],
        ['UNKNOWN_ERROR', 'SERVER', ERROR_MESSAGES.SERVER_ERROR],
        ['SOMETHING_NEW', 'SERVER', ERROR_MESSAGES.SERVER_ERROR],
    ])('should map %s to %s', (status, code, message) => {
        const error = appErrorFromLegacyStatus(status);
        expect(error?.code).toBe(code);
        expect(error?.userMessage).toBe(message);
    });
});

describe('appErrorFromFailure', () => {
    it.each([
        ['PERMISSION_DENIED', 403, 'API_KEY_INVALID'],
        ['UNAUTHENTICATED', 401, 'API_KEY_INVALID'],
        ['RESOURCE_EXHAUSTED', 429, 'QUOTA_EXCEEDED'],
        ['INVALID_ARGUMENT', 400, 'INVALID_REQUEST'],
        ['NOT_FOUND', 404, 'NOT_FOUND'],
        ['INTERNAL', 500, 'SERVER'],
        ['UNAVAILABLE', 503, 'SERVER'],
    ])('should map a Places error status %s (HTTP %d) to %s', (apiStatus, httpStatus, code) => {
        expect(appErrorFromFailure(placesError(httpStatus, apiStatus)).code).toBe(code);
    });

    it.each([
        [400, 'INVALID_REQUEST'],
        [401, 'API_KEY_INVALID'],
        [403, 'API_KEY_INVALID'],
        [404, 'NOT_FOUND'],
        [408, 'TIMEOUT'],
        [429, 'QUOTA_EXCEEDED'],
        [500, 'SERVER'],
        [502, 'SERVER'],
    ])('should map HTTP %d without a recognised body to %s', (httpStatus, code) => {
        expect(appErrorFromFailure(httpError(httpStatus, '<html>')).code).toBe(code);
    });

    it('should map a legacy status carried in an HTTP error body', () => {
        expect(appErrorFromFailure(httpError(403, { status: 'REQUEST_DENIED' })).code).toBe('API_KEY_INVALID');
    });

    it('should map a request that never got a response to NETWORK', () => {
        const error = new AxiosError('Network Error', 'ERR_NETWORK', config, {});
        const appError = appErrorFromFailure(error);
        expect(appError.code).toBe('NETWORK');
        expect(appError.userMessage).toBe(ERROR_MESSAGES.NETWORK_ERROR);
    });

    it.each(['ECONNABORTED', 'ETIMEDOUT'])('should map axios code %s to TIMEOUT', (axiosCode) => {
        const appError = appErrorFromFailure(new AxiosError('timeout', axiosCode, config, {}));
        expect(appError.code).toBe('TIMEOUT');
        expect(appError.userMessage).toBe(ERROR_MESSAGES.REQUEST_TIMEOUT);
    });

    it('should map an axios cancellation to CANCELLED', () => {
        expect(appErrorFromFailure(new CanceledError()).code).toBe('CANCELLED');
    });

    it('should map an AbortError to CANCELLED', () => {
        const abort = new Error('aborted');
        abort.name = 'AbortError';
        expect(appErrorFromFailure(abort).code).toBe('CANCELLED');
    });

    it('should return an existing AppError unchanged', () => {
        const original = new AppError('QUOTA_EXCEEDED', ERROR_MESSAGES.API_QUOTA_EXCEEDED);
        expect(appErrorFromFailure(original)).toBe(original);
    });

    it('should map anything else to UNKNOWN with a generic message', () => {
        const appError = appErrorFromFailure(new TypeError('x is undefined'));
        expect(appError.code).toBe('UNKNOWN');
        expect(appError.userMessage).toBe(ERROR_MESSAGES.UNKNOWN_ERROR);
    });

    it('should never expose the technical message to the user', () => {
        expect(appErrorFromFailure(placesError(403, 'PERMISSION_DENIED')).userMessage).not.toContain(
            'technical detail'
        );
    });
});

describe('isFatalApiError', () => {
    it.each([
        ['CANCELLED', true],
        ['API_KEY_INVALID', true],
        ['QUOTA_EXCEEDED', true],
        ['NETWORK', false],
        ['SERVER', false],
        ['INVALID_REQUEST', false],
    ] as const)('should treat %s as fatal=%s', (code, expected) => {
        expect(isFatalApiError(new AppError(code, ERROR_MESSAGES.SERVER_ERROR))).toBe(expected);
    });

    it('should treat a raw cancellation as fatal', () => {
        expect(isFatalApiError(new CanceledError())).toBe(true);
    });

    it('should not treat a plain error as fatal', () => {
        expect(isFatalApiError(new Error('boom'))).toBe(false);
    });
});
