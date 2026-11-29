import { Linking, Platform } from 'react-native';
import { openDeviceLocationSettings, openLocationSettings } from '../settings';
import { logger } from '../logger';

const mockLinking = jest.mocked(Linking);

beforeEach(() => {
    jest.clearAllMocks();
    mockLinking.openURL.mockResolvedValue(undefined);
    mockLinking.openSettings.mockResolvedValue(undefined);
    mockLinking.sendIntent.mockResolvedValue(undefined);
});

afterEach(() => {
    jest.restoreAllMocks();
});

describe('openDeviceLocationSettings', () => {
    it('should open the system location source settings on Android', async () => {
        jest.replaceProperty(Platform, 'OS', 'android');

        await openDeviceLocationSettings();

        expect(mockLinking.sendIntent).toHaveBeenCalledWith('android.settings.LOCATION_SOURCE_SETTINGS');
        expect(mockLinking.openSettings).not.toHaveBeenCalled();
    });

    it('should fall back to the app settings when Android cannot open location settings', async () => {
        jest.replaceProperty(Platform, 'OS', 'android');
        jest.spyOn(logger, 'warn').mockImplementation(() => undefined);
        mockLinking.sendIntent.mockRejectedValue(new Error('No activity found'));

        await openDeviceLocationSettings();

        expect(mockLinking.openSettings).toHaveBeenCalled();
    });

    it('should open the app settings on iOS', async () => {
        jest.replaceProperty(Platform, 'OS', 'ios');

        await openDeviceLocationSettings();

        expect(mockLinking.openURL).toHaveBeenCalledWith('app-settings:');
        expect(mockLinking.sendIntent).not.toHaveBeenCalled();
    });
});

describe('openLocationSettings', () => {
    it('should open the app settings page on Android', async () => {
        jest.replaceProperty(Platform, 'OS', 'android');

        await openLocationSettings();

        expect(mockLinking.openSettings).toHaveBeenCalled();
    });

    it('should log instead of rejecting when settings cannot be opened', async () => {
        jest.replaceProperty(Platform, 'OS', 'ios');
        const warn = jest.spyOn(logger, 'warn').mockImplementation(() => undefined);
        mockLinking.openURL.mockRejectedValue(new Error('Unsupported URL'));

        await expect(openLocationSettings()).resolves.toBeUndefined();
        expect(warn).toHaveBeenCalled();
    });
});
