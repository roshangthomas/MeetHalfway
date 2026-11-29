import { AxiosAdapter, AxiosError, AxiosResponse, CanceledError, InternalAxiosRequestConfig } from 'axios';
import { AppError } from '../../utils/errors';
import { logger } from '../../utils/logger';
import { TtlCache } from '../cache';
import {
    createGoogleMapsClient,
    createLegacyHttp,
    createPlacesClient,
    createPlacesHttp,
} from '../client';

const API_KEY = 'TEST_KEY_123';

type Reply =
    | { status: number; data: unknown }
    | { kind: 'network' }
    | { kind: 'timeout' }
    | { kind: 'hang' };

const createFakeAdapter = (replies: Reply[]) => {
    const calls: InternalAxiosRequestConfig[] = [];
    const adapter: AxiosAdapter = (config) => {
        calls.push(config);
        const reply = replies[Math.min(calls.length - 1, replies.length - 1)];
        if ('kind' in reply) {
            if (reply.kind === 'network') {
                return Promise.reject(new AxiosError('Network Error', 'ERR_NETWORK', config, {}));
            }
            if (reply.kind === 'timeout') {
                return Promise.reject(new AxiosError('timeout exceeded', 'ECONNABORTED', config, {}));
            }
            return new Promise((_, reject) => {
                config.signal?.addEventListener?.('abort', () => reject(new CanceledError(undefined, undefined, config)));
            });
        }
        const response: AxiosResponse = {
            status: reply.status,
            statusText: '',
            data: reply.data,
            headers: {},
            config,
        };
        if (reply.status >= 400) {
            return Promise.reject(new AxiosError(`Request failed with status code ${reply.status}`, 'ERR_BAD_REQUEST', config, {}, response));
        }
        return Promise.resolve(response);
    };
    return { adapter, calls };
};

interface Payload {
    status: string;
    value: number;
}
const isPayload = (data: unknown): data is Payload =>
    typeof data === 'object' && data !== null && 'value' in data && typeof data.value === 'number';

interface PlacesPayload {
    places: string[];
}
const isPlacesPayload = (data: unknown): data is PlacesPayload =>
    typeof data === 'object' && data !== null && 'places' in data && Array.isArray(data.places);

const legacyClient = (replies: Reply[], cache = new TtlCache<unknown>()) => {
    const http = createLegacyHttp(API_KEY);
    const fake = createFakeAdapter(replies);
    http.defaults.adapter = fake.adapter;
    return { client: createGoogleMapsClient(http, cache), calls: fake.calls };
};

const placesClientWith = (replies: Reply[]) => {
    const http = createPlacesHttp(API_KEY);
    const fake = createFakeAdapter(replies);
    http.defaults.adapter = fake.adapter;
    return { client: createPlacesClient(http), calls: fake.calls };
};

const expectAppError = async (promise: Promise<unknown>, code: string) => {
    await expect(promise).rejects.toBeInstanceOf(AppError);
    await expect(promise).rejects.toMatchObject({ code });
};

describe('googleMapsClient.get', () => {
    it('should send the key as a query parameter to the legacy base URL', async () => {
        const { client, calls } = legacyClient([{ status: 200, data: { status: 'OK', value: 1 } }]);
        await client.get('/geocode/json', { address: 'Paris' }, isPayload);
        expect(calls[0].baseURL).toBe('https://maps.googleapis.com/maps/api');
        expect(calls[0].url).toBe('/geocode/json');
        expect(calls[0].params).toMatchObject({ key: API_KEY, address: 'Paris' });
    });

    it.each(['OK', 'ZERO_RESULTS'])('should return the data when status is %s', async (status) => {
        const { client } = legacyClient([{ status: 200, data: { status, value: 7 } }]);
        await expect(client.get('/geocode/json', {}, isPayload)).resolves.toEqual({ status, value: 7 });
    });

    it.each([
        ['REQUEST_DENIED', 'API_KEY_INVALID'],
        ['OVER_QUERY_LIMIT', 'QUOTA_EXCEEDED'],
        ['INVALID_REQUEST', 'INVALID_REQUEST'],
        ['NOT_FOUND', 'NOT_FOUND'],
        ['UNKNOWN_ERROR', 'SERVER'],
    ])('should throw an AppError when status is %s', async (status, code) => {
        const { client } = legacyClient([{ status: 200, data: { status, value: 0 } }]);
        await expectAppError(client.get('/geocode/json', {}, isPayload), code);
    });

    it('should not cache an OVER_QUERY_LIMIT response', async () => {
        const { client, calls } = legacyClient([
            { status: 200, data: { status: 'OVER_QUERY_LIMIT', value: 0 } },
            { status: 200, data: { status: 'OK', value: 2 } },
        ]);
        await expectAppError(client.get('/geocode/json', { address: 'x' }, isPayload), 'QUOTA_EXCEEDED');
        await expect(client.get('/geocode/json', { address: 'x' }, isPayload)).resolves.toMatchObject({ value: 2 });
        expect(calls).toHaveLength(2);
    });

    it('should serve a repeated OK request from the cache', async () => {
        const { client, calls } = legacyClient([{ status: 200, data: { status: 'OK', value: 3 } }]);
        await client.get('/geocode/json', { address: 'x' }, isPayload);
        await client.get('/geocode/json', { address: 'x' }, isPayload);
        expect(calls).toHaveLength(1);
    });

    it('should refetch once the cache TTL has elapsed', async () => {
        let now = 0;
        const cache = new TtlCache<unknown>({ now: () => now });
        const { client, calls } = legacyClient([{ status: 200, data: { status: 'OK', value: 3 } }], cache);
        await client.get('/geocode/json', { address: 'x' }, isPayload, { cacheTTL: 1000 });
        now = 1000;
        await client.get('/geocode/json', { address: 'x' }, isPayload, { cacheTTL: 1000 });
        expect(calls).toHaveLength(2);
    });

    it('should treat a response that fails validation as a server error and not cache it', async () => {
        const { client, calls } = legacyClient([
            { status: 200, data: { status: 'OK', unexpected: true } },
            { status: 200, data: { status: 'OK', value: 4 } },
        ]);
        await expectAppError(client.get('/geocode/json', {}, isPayload), 'SERVER');
        await expect(client.get('/geocode/json', {}, isPayload)).resolves.toMatchObject({ value: 4 });
        expect(calls).toHaveLength(2);
    });

    it('should treat a response without a status as a server error', async () => {
        const { client } = legacyClient([{ status: 200, data: '<html>' }]);
        await expectAppError(client.get('/geocode/json', {}, isPayload), 'SERVER');
    });

    it.each([
        [{ status: 500, data: {} }, 'SERVER'],
        [{ status: 403, data: { status: 'REQUEST_DENIED' } }, 'API_KEY_INVALID'],
        [{ kind: 'network' }, 'NETWORK'],
        [{ kind: 'timeout' }, 'TIMEOUT'],
    ] as const)('should map transport failure %j to %s', async (reply, code) => {
        const { client } = legacyClient([reply]);
        await expectAppError(client.get('/geocode/json', {}, isPayload), code);
    });

    it('should reject with CANCELLED without sending when the signal is already aborted', async () => {
        const { client, calls } = legacyClient([{ status: 200, data: { status: 'OK', value: 1 } }]);
        const controller = new AbortController();
        controller.abort();
        await expectAppError(client.get('/geocode/json', {}, isPayload, { signal: controller.signal }), 'CANCELLED');
        expect(calls).toHaveLength(0);
    });

    it('should reject with CANCELLED when aborted mid-request', async () => {
        const { client } = legacyClient([{ kind: 'hang' }]);
        const controller = new AbortController();
        const pending = client.get('/geocode/json', {}, isPayload, { signal: controller.signal });
        controller.abort();
        await expectAppError(pending, 'CANCELLED');
    });
});

describe('placesClient', () => {
    it('should POST the body with the key and field mask headers', async () => {
        const { client, calls } = placesClientWith([{ status: 200, data: { places: [] } }]);
        await client.post('/places:searchNearby', { maxResultCount: 20 }, isPlacesPayload, {
            fieldMask: 'places.id',
        });
        expect(calls[0].baseURL).toBe('https://places.googleapis.com/v1');
        expect(calls[0].url).toBe('/places:searchNearby');
        expect(calls[0].method).toBe('post');
        expect(calls[0].headers['X-Goog-Api-Key']).toBe(API_KEY);
        expect(calls[0].headers['X-Goog-FieldMask']).toBe('places.id');
        expect(JSON.parse(String(calls[0].data))).toEqual({ maxResultCount: 20 });
        expect(calls[0].params).toBeUndefined();
    });

    it('should GET with query params and the field mask header', async () => {
        const { client, calls } = placesClientWith([{ status: 200, data: { places: ['a'] } }]);
        await client.get('/places/abc', { sessionToken: 'tok' }, isPlacesPayload, { fieldMask: 'id,location' });
        expect(calls[0].method).toBe('get');
        expect(calls[0].params).toEqual({ sessionToken: 'tok' });
        expect(calls[0].headers['X-Goog-FieldMask']).toBe('id,location');
    });

    it.each([
        [403, 'PERMISSION_DENIED', 'API_KEY_INVALID'],
        [429, 'RESOURCE_EXHAUSTED', 'QUOTA_EXCEEDED'],
        [400, 'INVALID_ARGUMENT', 'INVALID_REQUEST'],
        [404, 'NOT_FOUND', 'NOT_FOUND'],
        [503, 'UNAVAILABLE', 'SERVER'],
    ])('should map HTTP %d %s to %s', async (status, apiStatus, code) => {
        const { client } = placesClientWith([
            { status, data: { error: { code: status, message: 'detail', status: apiStatus } } },
        ]);
        await expectAppError(client.post('/places:autocomplete', {}, isPlacesPayload, { fieldMask: '*' }), code);
    });

    it('should not cache a failed request', async () => {
        const { client, calls } = placesClientWith([
            { status: 429, data: { error: { code: 429, message: 'x', status: 'RESOURCE_EXHAUSTED' } } },
            { status: 200, data: { places: [] } },
        ]);
        const request = () => client.post('/places:searchNearby', { a: 1 }, isPlacesPayload, { fieldMask: 'places.id' });
        await expectAppError(request(), 'QUOTA_EXCEEDED');
        await expect(request()).resolves.toEqual({ places: [] });
        expect(calls).toHaveLength(2);
    });

    it('should cache successes per body and field mask', async () => {
        const { client, calls } = placesClientWith([{ status: 200, data: { places: [] } }]);
        await client.post('/places:searchNearby', { a: 1 }, isPlacesPayload, { fieldMask: 'places.id' });
        await client.post('/places:searchNearby', { a: 1 }, isPlacesPayload, { fieldMask: 'places.id' });
        await client.post('/places:searchNearby', { a: 2 }, isPlacesPayload, { fieldMask: 'places.id' });
        await client.post('/places:searchNearby', { a: 1 }, isPlacesPayload, { fieldMask: 'places.name' });
        expect(calls).toHaveLength(3);
    });

    it('should treat a response that fails validation as a server error', async () => {
        const { client } = placesClientWith([{ status: 200, data: { unexpected: true } }]);
        await expectAppError(client.get('/places/abc', {}, isPlacesPayload, { fieldMask: 'id' }), 'SERVER');
    });
});

describe('client logging', () => {
    /** Every string reachable from the logged arguments (cycle-safe), so a logged raw error is caught. */
    const collectStrings = (value: unknown, seen = new WeakSet<object>()): string[] => {
        if (typeof value === 'string') return [value];
        if (typeof value !== 'object' || value === null || seen.has(value)) return [];
        seen.add(value);
        const own = Object.getOwnPropertyNames(value).map((key) => Reflect.get(value, key));
        return own.flatMap((child) => collectStrings(child, seen));
    };

    const loggedText = (spies: jest.SpyInstance[]): string =>
        spies
            .flatMap((spy) => spy.mock.calls)
            .flat()
            .flatMap((arg: unknown) => collectStrings(arg))
            .join('\n');

    it('should log failures with the endpoint and status but never the API key', async () => {
        const spies = (['log', 'info', 'warn', 'error'] as const).map((method) =>
            jest.spyOn(logger, method).mockImplementation(() => false)
        );

        const legacy = legacyClient([
            { status: 200, data: { status: 'REQUEST_DENIED', value: 0, error_message: 'bad key' } },
            { status: 403, data: { status: 'REQUEST_DENIED' } },
            { kind: 'network' },
        ]);
        const places = placesClientWith([
            { status: 403, data: { error: { code: 403, message: 'denied', status: 'PERMISSION_DENIED' } } },
        ]);

        await expect(legacy.client.get('/geocode/json', { address: 'a' }, isPayload)).rejects.toThrow();
        await expect(legacy.client.get('/geocode/json', { address: 'b' }, isPayload)).rejects.toThrow();
        await expect(legacy.client.get('/geocode/json', { address: 'c' }, isPayload)).rejects.toThrow();
        await expect(places.client.post('/places:autocomplete', {}, isPlacesPayload, { fieldMask: '*' })).rejects.toThrow();

        const text = loggedText(spies);
        expect(text).toContain('/geocode/json');
        expect(text).toContain('REQUEST_DENIED');
        expect(text).toContain('PERMISSION_DENIED');
        expect(text).not.toContain(API_KEY);

        spies.forEach((spy) => spy.mockRestore());
    });
});
