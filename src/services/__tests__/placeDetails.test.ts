import { CACHE_TTL, placesClient } from '../../api/client';
import { validated } from '../__testUtils__/googleClientMock';
import { createAppError } from '../../api/apiErrors';
import { ERROR_MESSAGES } from '../../constants/messages';
import { getPlaceDetails } from '../placeDetails';

jest.mock('../../api/client', () => ({
    ...jest.requireActual<typeof import('../../api/client')>('../../api/client'),
    placesClient: { get: jest.fn(), post: jest.fn(), clearCache: jest.fn() },
}));

const mockGet = jest.mocked(placesClient.get);
const respond = (data: unknown) => mockGet.mockImplementation(async (_path, _params, guard) => validated(data, guard));

const WEEK = [
    'Monday: 11:00 AM – 10:00 PM',
    'Tuesday: 11:00 AM – 10:00 PM',
    'Wednesday: 11:00 AM – 10:00 PM',
    'Thursday: 11:00 AM – 10:00 PM',
    'Friday: 11:00 AM – 2:00 AM',
    'Saturday: Open 24 hours',
    'Sunday: Closed',
];

beforeEach(() => {
    jest.clearAllMocks();
});

describe('getPlaceDetails', () => {
    it('should request only the detail-screen fields for the place', async () => {
        respond({ id: 'p1' });
        await getPlaceDetails('p1');

        const [path, params, , options] = mockGet.mock.calls[0];
        expect(path).toBe('/places/p1');
        // English day names, so the detail screen can find today's entry by name.
        expect(params).toEqual({ languageCode: 'en' });
        expect(options.fieldMask.split(',').sort()).toEqual(
            [
                'id',
                'nationalPhoneNumber',
                'regularOpeningHours.weekdayDescriptions',
                'currentOpeningHours.openNow',
                'utcOffsetMinutes',
            ].sort()
        );
    });

    it("should not cache the live open state longer than search results are cached", async () => {
        respond({ id: 'p1' });
        await getPlaceDetails('p1');
        expect(mockGet.mock.calls[0][3].cacheTTL).toBeLessThanOrEqual(CACHE_TTL.PLACES_NEARBY);
    });

    it('should map the detail fields', async () => {
        respond({
            id: 'p1',
            nationalPhoneNumber: '(510) 555-0100',
            regularOpeningHours: { weekdayDescriptions: WEEK },
            currentOpeningHours: { openNow: false },
            utcOffsetMinutes: -480,
        });
        await expect(getPlaceDetails('p1')).resolves.toEqual({
            phoneNumber: '(510) 555-0100',
            openingHours: { weekdayDescriptions: WEEK },
            isOpenNow: false,
            utcOffsetMinutes: -480,
        });
    });

    it('should use null for every missing field', async () => {
        respond({ id: 'p1' });
        await expect(getPlaceDetails('p1')).resolves.toEqual({
            phoneNumber: null,
            openingHours: null,
            isOpenNow: null,
            utcOffsetMinutes: null,
        });
    });

    it('should treat empty weekday descriptions as no hours', async () => {
        respond({ id: 'p1', regularOpeningHours: { weekdayDescriptions: [] } });
        const details = await getPlaceDetails('p1');
        expect(details.openingHours).toBeNull();
    });

    it('should reject a malformed response with a server error', async () => {
        respond({ id: 'p1', utcOffsetMinutes: 'minus eight' });
        await expect(getPlaceDetails('p1')).rejects.toMatchObject({ code: 'SERVER' });
    });

    it('should say the place is no longer listed when Google does not know it', async () => {
        mockGet.mockRejectedValue(createAppError('NOT_FOUND'));
        await expect(getPlaceDetails('gone')).rejects.toMatchObject({
            code: 'NOT_FOUND',
            userMessage: ERROR_MESSAGES.PLACE_NOT_FOUND,
        });
    });

    it('should pass other failures through unchanged', async () => {
        const failure = createAppError('NETWORK');
        mockGet.mockRejectedValue(failure);
        await expect(getPlaceDetails('p1')).rejects.toBe(failure);
    });

    it('should pass the abort signal to the client', async () => {
        respond({ id: 'p1' });
        const controller = new AbortController();
        await getPlaceDetails('p1', controller.signal);
        expect(mockGet.mock.calls[0][3].signal).toBe(controller.signal);
    });
});
