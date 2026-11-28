import { createAppError } from '../../api/apiErrors';
import type { ResponseGuard } from '../../api/client';

/**
 * Mirrors what the real API clients do with a response: data that fails the caller's
 * guard becomes a SERVER AppError. Lets service tests feed fixtures through a mocked client
 * while still proving the service validates the shape it relies on.
 */
export function validated<T>(data: unknown, guard: ResponseGuard<T>): T {
    if (!guard(data)) {
        throw createAppError('SERVER');
    }
    return data;
}

/** Never resolves; rejects like the real clients do once the signal is (or already was) aborted. */
export function pendingUntilAborted(signal?: AbortSignal): Promise<never> {
    return new Promise((_, reject) => {
        if (signal?.aborted) {
            reject(createAppError('CANCELLED'));
            return;
        }
        signal?.addEventListener('abort', () => reject(createAppError('CANCELLED')));
    });
}
