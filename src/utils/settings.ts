import { Platform, Linking } from 'react-native';
import { logger } from './logger';

const ANDROID_LOCATION_SOURCE_SETTINGS = 'android.settings.LOCATION_SOURCE_SETTINGS';

/** Opens this app's page in the system Settings app, where location permission is granted. */
export const openLocationSettings = async (): Promise<void> => {
    try {
        if (Platform.OS === 'ios') {
            await Linking.openURL('app-settings:');
        } else {
            await Linking.openSettings();
        }
    } catch (error) {
        logger.warn('Failed to open app settings:', error);
    }
};

/**
 * Opens the device-wide Location Services switch. Android has an intent for it; iOS offers no
 * public link to that screen, so the app's settings page is the closest place.
 */
export const openDeviceLocationSettings = async (): Promise<void> => {
    if (Platform.OS === 'android') {
        try {
            await Linking.sendIntent(ANDROID_LOCATION_SOURCE_SETTINGS);
            return;
        } catch (error) {
            logger.warn('Failed to open device location settings:', error);
        }
    }
    await openLocationSettings();
};
