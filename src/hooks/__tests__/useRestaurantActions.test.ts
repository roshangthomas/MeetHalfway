import { Alert, Linking, Platform, Share } from 'react-native';
import { act, renderHook } from '@testing-library/react-native';
import { useRestaurantActions, RestaurantActionsInput } from '../useRestaurantActions';
import { ERROR_MESSAGES } from '../../constants';
import { logger } from '../../utils/logger';

const mockLinking = jest.mocked(Linking);

const INPUT: RestaurantActionsInput = {
    restaurant: {
        id: 'place-123',
        name: 'Blue Bottle',
        address: '300 Webster St, Oakland',
        latitude: 37.8,
        longitude: -122.27,
    },
    phoneNumber: '(510) 555-0100',
    userLocation: { latitude: 37.87, longitude: -122.27 },
    travelMode: 'walking',
};

async function actions(overrides: Partial<RestaurantActionsInput> = {}) {
    const { result } = await renderHook(() => useRestaurantActions({ ...INPUT, ...overrides }));
    return result.current;
}

let alert: jest.SpyInstance;
let share: jest.SpyInstance;

beforeEach(() => {
    jest.clearAllMocks();
    jest.restoreAllMocks();
    alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    share = jest.spyOn(Share, 'share').mockResolvedValue({ action: Share.sharedAction, activityType: undefined });
    jest.spyOn(logger, 'error').mockImplementation(() => undefined);
    mockLinking.openURL.mockResolvedValue(undefined);
});

describe('useRestaurantActions', () => {
    describe('openAddress', () => {
        it('should open Google Maps for the venue on Android', async () => {
            jest.replaceProperty(Platform, 'OS', 'android');

            const { openAddress } = await actions();
            await act(async () => openAddress());

            expect(mockLinking.openURL).toHaveBeenCalledWith(expect.stringContaining('https://www.google.com/maps/search/'));
            expect(mockLinking.openURL).toHaveBeenCalledWith(expect.stringContaining('query_place_id=place-123'));
        });

        it('should open Apple Maps for the venue on iOS', async () => {
            jest.replaceProperty(Platform, 'OS', 'ios');

            const { openAddress } = await actions();
            await act(async () => openAddress());

            expect(mockLinking.openURL).toHaveBeenCalledWith(expect.stringContaining('https://maps.apple.com/'));
        });
    });

    describe('callRestaurant', () => {
        it('should dial the venue number without formatting characters', async () => {
            const { callRestaurant } = await actions();
            await act(async () => callRestaurant());

            expect(mockLinking.openURL).toHaveBeenCalledWith('tel:5105550100');
        });

        it('should tell the user when the device cannot place calls', async () => {
            mockLinking.openURL.mockRejectedValue(new Error('No app handles tel:'));

            const { callRestaurant } = await actions();
            await act(async () => callRestaurant());

            expect(alert).toHaveBeenCalledWith(expect.any(String), ERROR_MESSAGES.PHONE_CALL_FAILED);
        });

        it('should do nothing when the venue has no phone number', async () => {
            const { callRestaurant } = await actions({ phoneNumber: null });
            await act(async () => callRestaurant());

            expect(mockLinking.openURL).not.toHaveBeenCalled();
        });
    });

    describe('shareLocation', () => {
        it('should pass the link once, as the url, on iOS', async () => {
            jest.replaceProperty(Platform, 'OS', 'ios');

            const { shareLocation } = await actions();
            await act(async () => shareLocation());

            const [content] = share.mock.calls[0];
            expect(content.url).toContain('https://maps.apple.com/');
            expect(content.message).toContain('Blue Bottle');
            expect(content.message).not.toContain('https://');
        });

        it('should pass the link once, inside the message, on Android', async () => {
            jest.replaceProperty(Platform, 'OS', 'android');

            const { shareLocation } = await actions();
            await act(async () => shareLocation());

            const [content] = share.mock.calls[0];
            expect(content.url).toBeUndefined();
            expect(content.message.match(/https:\/\//g)).toHaveLength(1);
        });
    });

    describe('openDirections', () => {
        it('should open directions from the user to the venue', async () => {
            jest.replaceProperty(Platform, 'OS', 'android');

            const { openDirections } = await actions();
            await act(async () => openDirections());

            expect(mockLinking.openURL).toHaveBeenCalledWith(expect.stringContaining('travelmode=walking'));
        });

        it('should explain why directions cannot open when the starting location is unknown', async () => {
            const { openDirections } = await actions({ userLocation: null });
            await act(async () => openDirections());

            expect(mockLinking.openURL).not.toHaveBeenCalled();
            expect(alert).toHaveBeenCalledWith(expect.any(String), ERROR_MESSAGES.DIRECTIONS_START_UNKNOWN);
        });

        it('should tell the user when no maps app can open', async () => {
            mockLinking.openURL.mockRejectedValue(new Error('No maps app'));

            const { openDirections } = await actions();
            await act(async () => openDirections());

            expect(alert).toHaveBeenCalledWith(expect.any(String), ERROR_MESSAGES.OPEN_MAPS_FAILED);
        });
    });
});
