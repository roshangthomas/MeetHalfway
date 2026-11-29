import { googleMapsClient, placesClient } from '../../api/client';
import { createAppError } from '../../api/apiErrors';
import { ERROR_MESSAGES } from '../../constants';
import { validated } from '../__testUtils__/googleClientMock';
import { geocodeAddress, resolveLocation, reverseGeocodeAreaName } from '../geocoding';

jest.mock('../../api/client', () => ({
    ...jest.requireActual<typeof import('../../api/client')>('../../api/client'),
    googleMapsClient: { get: jest.fn(), clearCache: jest.fn() },
    placesClient: { get: jest.fn(), post: jest.fn(), clearCache: jest.fn() },
}));

const mockLegacyGet = jest.mocked(googleMapsClient.get);
const mockPlacesGet = jest.mocked(placesClient.get);

const geocodeOk = (lat: number, lng: number) => ({
    status: 'OK',
    results: [{ geometry: { location: { lat, lng } } }],
});
const respondLegacy = (data: unknown) =>
    mockLegacyGet.mockImplementation(async (_endpoint, _params, guard) => validated(data, guard));

beforeEach(() => {
    jest.clearAllMocks();
});

describe('geocodeAddress', () => {
    it('should return the first result for the address', async () => {
        respondLegacy(geocodeOk(48.85, 2.35));
        await expect(geocodeAddress('Paris')).resolves.toEqual({ latitude: 48.85, longitude: 2.35 });
        expect(mockLegacyGet.mock.calls[0][0]).toBe('/geocode/json');
        expect(mockLegacyGet.mock.calls[0][1]).toEqual({ address: 'Paris' });
    });

    it('should reject with the invalid-address message when nothing matches', async () => {
        respondLegacy({ status: 'ZERO_RESULTS', results: [] });
        await expect(geocodeAddress('qwertyuiop')).rejects.toMatchObject({
            code: 'GEOCODING_FAILED',
            userMessage: ERROR_MESSAGES.PARTNER_LOCATION_INVALID,
        });
    });

    it('should reject a blank address without calling the API', async () => {
        await expect(geocodeAddress('   ')).rejects.toMatchObject({ userMessage: ERROR_MESSAGES.PARTNER_LOCATION_INVALID });
        expect(mockLegacyGet).not.toHaveBeenCalled();
    });

    it('should let API failures through unchanged', async () => {
        mockLegacyGet.mockRejectedValue(createAppError('API_KEY_INVALID'));
        await expect(geocodeAddress('Paris')).rejects.toMatchObject({ code: 'API_KEY_INVALID' });
    });
});

describe('resolveLocation', () => {
    it('should resolve a selected prediction with its session token instead of geocoding', async () => {
        mockPlacesGet.mockImplementation(async (_p, _q, guard) =>
            validated({ id: 'p1', location: { latitude: 1, longitude: 2 }, formattedAddress: 'A' }, guard)
        );
        await expect(resolveLocation('Somewhere', 'p1', 'tok')).resolves.toEqual({ latitude: 1, longitude: 2 });
        expect(mockPlacesGet.mock.calls[0][1]).toEqual({ sessionToken: 'tok' });
        expect(mockLegacyGet).not.toHaveBeenCalled();
    });

    it('should fall back to geocoding the address when the place lookup fails', async () => {
        mockPlacesGet.mockRejectedValue(createAppError('NOT_FOUND'));
        respondLegacy(geocodeOk(3, 4));
        await expect(resolveLocation('Somewhere', 'stale-id', 'tok')).resolves.toEqual({ latitude: 3, longitude: 4 });
    });

    it('should not fall back when the lookup was cancelled', async () => {
        mockPlacesGet.mockRejectedValue(createAppError('CANCELLED'));
        await expect(resolveLocation('Somewhere', 'p1', 'tok')).rejects.toMatchObject({ code: 'CANCELLED' });
        expect(mockLegacyGet).not.toHaveBeenCalled();
    });

    it('should geocode when there is no place id', async () => {
        respondLegacy(geocodeOk(5, 6));
        await expect(resolveLocation('Somewhere', null)).resolves.toEqual({ latitude: 5, longitude: 6 });
        expect(mockPlacesGet).not.toHaveBeenCalled();
    });
});

describe('reverseGeocodeAreaName', () => {
    const component = (name: string, types: string[]) => ({ long_name: name, short_name: name.slice(0, 3), types });
    const reverse = (components: ReturnType<typeof component>[]) => ({
        status: 'OK',
        results: [{ geometry: { location: { lat: 1, lng: 2 } }, address_components: components }],
    });

    it('should ask for neighbourhood-level results at the location', async () => {
        respondLegacy(reverse([component('Mission District', ['neighborhood', 'political'])]));
        await reverseGeocodeAreaName({ latitude: 37.759, longitude: -122.415 });
        expect(mockLegacyGet.mock.calls[0][1]).toEqual({
            latlng: '37.759000,-122.415000',
            result_type: 'neighborhood|sublocality|locality',
        });
    });

    it("should return the neighbourhood's name", async () => {
        respondLegacy(reverse([component('San Francisco', ['locality']), component('Mission District', ['neighborhood'])]));
        await expect(reverseGeocodeAreaName({ latitude: 1, longitude: 2 })).resolves.toBe('Mission District');
    });

    it('should fall back to the locality when there is no neighbourhood', async () => {
        respondLegacy(reverse([component('Oakland', ['locality', 'political'])]));
        await expect(reverseGeocodeAreaName({ latitude: 1, longitude: 2 })).resolves.toBe('Oakland');
    });

    it('should return null when nothing matches', async () => {
        respondLegacy({ status: 'ZERO_RESULTS', results: [] });
        await expect(reverseGeocodeAreaName({ latitude: 1, longitude: 2 })).resolves.toBeNull();
    });

    it.each([['QUOTA_EXCEEDED'], ['CANCELLED'], ['NETWORK']] as const)('should return null on %s', async (code) => {
        mockLegacyGet.mockRejectedValue(createAppError(code));
        await expect(reverseGeocodeAreaName({ latitude: 1, longitude: 2 })).resolves.toBeNull();
    });
});
