import * as ExpoLocation from 'expo-location';
import { ERROR_MESSAGES } from '../../constants';
import { getCurrentLocation, getLastKnownLocation } from '../location';

jest.mock('expo-location', () => ({
    Accuracy: { Low: 2, Balanced: 3 },
    requestForegroundPermissionsAsync: jest.fn(),
    getForegroundPermissionsAsync: jest.fn(),
    getLastKnownPositionAsync: jest.fn(),
    getCurrentPositionAsync: jest.fn(),
}));

const position = (latitude: number, longitude: number) => ({
    coords: { latitude, longitude, altitude: null, accuracy: 10, altitudeAccuracy: null, heading: null, speed: null },
    timestamp: 0,
});

beforeEach(() => {
    jest.clearAllMocks();
});

describe('getLastKnownLocation', () => {
    it('should only accept a fix from the last 10 minutes that is accurate to 1 km', async () => {
        jest.mocked(ExpoLocation.getLastKnownPositionAsync).mockResolvedValue(position(1, 2));
        await expect(getLastKnownLocation()).resolves.toEqual({ latitude: 1, longitude: 2 });
        expect(ExpoLocation.getLastKnownPositionAsync).toHaveBeenCalledWith({ maxAge: 600000, requiredAccuracy: 1000 });
    });

    it('should return null when there is no recent fix', async () => {
        jest.mocked(ExpoLocation.getLastKnownPositionAsync).mockResolvedValue(null);
        await expect(getLastKnownLocation()).resolves.toBeNull();
    });
});

describe('getCurrentLocation', () => {
    it('should reject with a typed permission error when permission is denied', async () => {
        await expect(getCurrentLocation('denied')).rejects.toMatchObject({
            code: 'LOCATION_PERMISSION_DENIED',
            message: ERROR_MESSAGES.LOCATION_PERMISSION_DENIED,
        });
    });

    it('should clear its timeout once a position arrives', async () => {
        jest.useFakeTimers();
        jest.mocked(ExpoLocation.getCurrentPositionAsync).mockResolvedValue(position(3, 4));

        await expect(getCurrentLocation('granted')).resolves.toEqual({ latitude: 3, longitude: 4 });

        expect(jest.getTimerCount()).toBe(0);
        jest.useRealTimers();
    });

    it('should reject with the timeout message when no position arrives in time', async () => {
        jest.useFakeTimers();
        jest.mocked(ExpoLocation.getCurrentPositionAsync).mockReturnValue(new Promise(() => undefined));

        const pending = getCurrentLocation('granted', false, 5000);
        jest.advanceTimersByTime(5000);

        await expect(pending).rejects.toMatchObject({ message: ERROR_MESSAGES.LOCATION_TIMEOUT });
        jest.useRealTimers();
    });
});
