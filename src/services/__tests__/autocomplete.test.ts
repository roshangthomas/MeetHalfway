import { placesClient } from '../../api/client';
import { validated } from '../__testUtils__/googleClientMock';
import { getPlacePredictions, resolvePlaceLocation } from '../autocomplete';

jest.mock('../../api/client', () => ({
    ...jest.requireActual<typeof import('../../api/client')>('../../api/client'),
    placesClient: { get: jest.fn(), post: jest.fn(), clearCache: jest.fn() },
}));

const mockPost = jest.mocked(placesClient.post);
const mockGet = jest.mocked(placesClient.get);

const respondPost = (data: unknown) => mockPost.mockImplementation(async (_path, _body, guard) => validated(data, guard));
const respondGet = (data: unknown) => mockGet.mockImplementation(async (_path, _params, guard) => validated(data, guard));

beforeEach(() => {
    jest.clearAllMocks();
});

describe('getPlacePredictions', () => {
    const suggestions = {
        suggestions: [
            { placePrediction: { placeId: 'p1', text: { text: 'Blue Bottle, Oakland, CA' } } },
            { queryPrediction: { text: { text: 'coffee near me' } } },
            { placePrediction: { placeId: 'p2', text: { text: 'Blue Door, Berkeley, CA' } } },
        ],
    };

    it('should POST the input, session token and a 50 km location bias', async () => {
        respondPost(suggestions);
        await getPlacePredictions('blue', { sessionToken: 'tok-1', bias: { latitude: 37.8, longitude: -122.27 } });

        const [path, body, , options] = mockPost.mock.calls[0];
        expect(path).toBe('/places:autocomplete');
        expect(body).toEqual({
            input: 'blue',
            sessionToken: 'tok-1',
            locationBias: { circle: { center: { latitude: 37.8, longitude: -122.27 }, radius: 50000 } },
        });
        expect(options.fieldMask).toContain('suggestions.placePrediction.placeId');
    });

    it('should omit the location bias when the location is unknown', async () => {
        respondPost(suggestions);
        await getPlacePredictions('blue', { sessionToken: 'tok-1', bias: null });
        expect(mockPost.mock.calls[0][1]).toEqual({ input: 'blue', sessionToken: 'tok-1' });
    });

    it('should return place predictions only, in API order', async () => {
        respondPost(suggestions);
        await expect(getPlacePredictions('blue', { sessionToken: 't' })).resolves.toEqual([
            { place_id: 'p1', description: 'Blue Bottle, Oakland, CA' },
            { place_id: 'p2', description: 'Blue Door, Berkeley, CA' },
        ]);
    });

    it('should return an empty list when the API returns no suggestions', async () => {
        respondPost({});
        await expect(getPlacePredictions('zzzz', { sessionToken: 't' })).resolves.toEqual([]);
    });

    it('should pass the abort signal to the client', async () => {
        respondPost(suggestions);
        const controller = new AbortController();
        await getPlacePredictions('blue', { sessionToken: 't', signal: controller.signal });
        expect(mockPost.mock.calls[0][3].signal).toBe(controller.signal);
    });

    it('should reject a malformed response with a server error', async () => {
        respondPost({ suggestions: [{ placePrediction: { placeId: 42 } }] });
        await expect(getPlacePredictions('blue', { sessionToken: 't' })).rejects.toMatchObject({ code: 'SERVER' });
    });
});

describe('resolvePlaceLocation', () => {
    const place = {
        id: 'p1',
        location: { latitude: 37.8, longitude: -122.27 },
        formattedAddress: '300 Webster St, Oakland, CA 94607, USA',
    };

    it('should fetch the place with the session token and an essentials-only field mask', async () => {
        respondGet(place);
        await resolvePlaceLocation('p1', 'tok-1');

        const [path, params, , options] = mockGet.mock.calls[0];
        expect(path).toBe('/places/p1');
        expect(params).toEqual({ sessionToken: 'tok-1' });
        expect(options.fieldMask).toBe('id,location,formattedAddress');
    });

    it('should return the location and formatted address', async () => {
        respondGet(place);
        await expect(resolvePlaceLocation('p1', 'tok-1')).resolves.toEqual({
            location: { latitude: 37.8, longitude: -122.27 },
            address: '300 Webster St, Oakland, CA 94607, USA',
        });
    });

    it('should not send a session token when there is none', async () => {
        respondGet(place);
        await resolvePlaceLocation('p1', null);
        expect(mockGet.mock.calls[0][1]).toEqual({});
    });

    it('should reject with a server error when the place has no location', async () => {
        respondGet({ id: 'p1', formattedAddress: 'Somewhere' });
        await expect(resolvePlaceLocation('p1', null)).rejects.toMatchObject({ code: 'SERVER' });
    });
});
