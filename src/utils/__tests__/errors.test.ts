import { CanceledError } from 'axios';
import { ERROR_MESSAGES } from '../../constants';
import { AppError, isAppError, isCancellation, toUserMessage } from '../errors';

const FALLBACK = ERROR_MESSAGES.RESTAURANT_SEARCH_FAILED;

describe('AppError', () => {
    it('should expose its code and user message', () => {
        const error = new AppError('QUOTA_EXCEEDED', ERROR_MESSAGES.API_QUOTA_EXCEEDED);
        expect(error.code).toBe('QUOTA_EXCEEDED');
        expect(error.userMessage).toBe(ERROR_MESSAGES.API_QUOTA_EXCEEDED);
        expect(error).toBeInstanceOf(Error);
    });

    it('should keep the underlying cause', () => {
        const cause = new Error('socket hang up');
        expect(new AppError('NETWORK', ERROR_MESSAGES.NETWORK_ERROR, { cause }).cause).toBe(cause);
    });
});

describe('isAppError', () => {
    it('should be true only for AppError instances', () => {
        expect(isAppError(new AppError('UNKNOWN', FALLBACK))).toBe(true);
        expect(isAppError(new Error('nope'))).toBe(false);
        expect(isAppError('nope')).toBe(false);
    });
});

describe('toUserMessage', () => {
    it('should return the AppError user message when given an AppError', () => {
        const error = new AppError('QUOTA_EXCEEDED', ERROR_MESSAGES.API_QUOTA_EXCEEDED);
        expect(toUserMessage(error, FALLBACK)).toBe(ERROR_MESSAGES.API_QUOTA_EXCEEDED);
    });

    it('should return the fallback for a technical error message', () => {
        expect(toUserMessage(new Error('Request failed with status code 403'), FALLBACK)).toBe(FALLBACK);
    });

    it('should pass through an Error whose message is already a known user message', () => {
        expect(toUserMessage(new Error(ERROR_MESSAGES.NETWORK_ERROR), FALLBACK)).toBe(
            ERROR_MESSAGES.NETWORK_ERROR
        );
    });

    it('should return the fallback for non-Error values', () => {
        expect(toUserMessage(undefined, FALLBACK)).toBe(FALLBACK);
    });
});

describe('isCancellation', () => {
    it('should be true for a CANCELLED AppError', () => {
        expect(isCancellation(new AppError('CANCELLED', FALLBACK))).toBe(true);
    });

    it('should be true for an axios CanceledError', () => {
        expect(isCancellation(new CanceledError())).toBe(true);
    });

    it('should be true for an AbortError', () => {
        const abort = new Error('aborted');
        abort.name = 'AbortError';
        expect(isCancellation(abort)).toBe(true);
    });

    it('should be false for other errors', () => {
        expect(isCancellation(new AppError('NETWORK', ERROR_MESSAGES.NETWORK_ERROR))).toBe(false);
        expect(isCancellation(new Error('boom'))).toBe(false);
    });
});
