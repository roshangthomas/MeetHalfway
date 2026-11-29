import { googleMapsClient, placesClient, QueryParams } from '../../api/client';
import { appErrorFromLegacyStatus, createAppError, throwIfAborted } from '../../api/apiErrors';
import { pendingUntilAborted, validated } from './googleClientMock';

type Handler<P> = (path: string, payload: P) => unknown;

export interface FakeGoogleHandlers {
    legacy?: Handler<QueryParams>;
    placesGet?: Handler<QueryParams>;
    placesPost?: Handler<object>;
}

export interface RecordedCall {
    api: 'legacy' | 'places';
    path: string;
    payload: QueryParams | object;
}

const statusOf = (data: unknown): string | null =>
    typeof data === 'object' && data !== null && 'status' in data && typeof data.status === 'string' ? data.status : null;

/** Settles with the handler's result, or rejects as CANCELLED if the signal aborts first. */
const settle = (result: unknown, signal?: AbortSignal): Promise<unknown> =>
    Promise.race([Promise.resolve(result), pendingUntilAborted(signal)]);

/**
 * Routes calls on the mocked API client module to scenario handlers, behaving like the real
 * clients: an aborted signal rejects, legacy failure statuses become AppErrors, and responses
 * are checked with the caller's guard. Handlers may throw an AppError to simulate HTTP failures.
 * Requires `jest.mock('../../api/client', …)` with jest.fn() clients in the test file.
 */
export function installFakeGoogle(handlers: FakeGoogleHandlers): RecordedCall[] {
    const calls: RecordedCall[] = [];

    jest.mocked(googleMapsClient.get).mockImplementation(async (endpoint, params, guard, options) => {
        throwIfAborted(options?.signal);
        calls.push({ api: 'legacy', path: endpoint, payload: params });
        const data = await settle(handlers.legacy?.(endpoint, params), options?.signal);
        const status = statusOf(data);
        const error = status === null ? createAppError('SERVER') : appErrorFromLegacyStatus(status);
        if (error) {
            throw error;
        }
        return validated(data, guard);
    });

    jest.mocked(placesClient.get).mockImplementation(async (path, params, guard, options) => {
        throwIfAborted(options.signal);
        calls.push({ api: 'places', path, payload: params });
        return validated(await settle(handlers.placesGet?.(path, params), options.signal), guard);
    });

    jest.mocked(placesClient.post).mockImplementation(async (path, body, guard, options) => {
        throwIfAborted(options.signal);
        calls.push({ api: 'places', path, payload: body });
        return validated(await settle(handlers.placesPost?.(path, body), options.signal), guard);
    });

    return calls;
}
