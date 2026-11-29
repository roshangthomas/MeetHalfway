import { useCallback } from 'react';
import { Alert, Linking, Platform, Share, ShareContent } from 'react-native';
import { ERROR_MESSAGES } from '../constants';
import { getDirectionsUrl, getShareMessage, getShareUrl, logger } from '../utils';
import type { Location, Restaurant, TravelMode } from '../types';

export interface RestaurantActionsInput {
    restaurant: Pick<Restaurant, 'id' | 'name' | 'address' | 'latitude' | 'longitude'>;
    phoneNumber: string | null | undefined;
    /** The user's starting point; directions need it. */
    userLocation: Location | null | undefined;
    travelMode: TravelMode;
}

export interface RestaurantActions {
    /** Opens the venue in the platform's maps app (Apple Maps on iOS, Google Maps on Android). */
    openAddress: () => void;
    callRestaurant: () => void;
    shareLocation: () => Promise<void>;
    openDirections: () => void;
}

const showActionFailed = (message: string) => {
    Alert.alert(ERROR_MESSAGES.ACTION_UNAVAILABLE_TITLE, message);
};

const openUrl = async (url: string, failureMessage: string, logContext: string) => {
    try {
        await Linking.openURL(url);
    } catch (error) {
        logger.error(logContext, error);
        showActionFailed(failureMessage);
    }
};

/** Share content that carries the maps link exactly once for the current platform. */
const buildShareContent = (input: RestaurantActionsInput['restaurant'], mapsUrl: string): ShareContent => {
    if (Platform.OS === 'ios') {
        // iOS shares `url` alongside `message`, so the message must not repeat the link.
        return { message: getShareMessage(input.name, input.address, '').trim(), url: mapsUrl };
    }
    return { message: getShareMessage(input.name, input.address, mapsUrl), title: input.name };
};

/** Handlers for the detail screen's address, call, share and directions actions. */
export function useRestaurantActions({
    restaurant,
    phoneNumber,
    userLocation,
    travelMode,
}: RestaurantActionsInput): RestaurantActions {
    const { id, name, address, latitude, longitude } = restaurant;

    const openAddress = useCallback(() => {
        const url = getShareUrl(name, { latitude, longitude }, id);
        openUrl(url, ERROR_MESSAGES.OPEN_MAPS_FAILED, 'Error opening address in maps');
    }, [id, name, latitude, longitude]);

    const callRestaurant = useCallback(() => {
        const dialable = phoneNumber?.replace(/[^\d+]/g, '');
        if (!dialable) return;
        openUrl(`tel:${dialable}`, ERROR_MESSAGES.PHONE_CALL_FAILED, 'Error starting phone call');
    }, [phoneNumber]);

    const shareLocation = useCallback(async () => {
        const mapsUrl = getShareUrl(name, { latitude, longitude }, id);
        try {
            await Share.share(buildShareContent({ id, name, address, latitude, longitude }, mapsUrl));
        } catch (error) {
            logger.error('Error sharing location:', error);
        }
    }, [id, name, address, latitude, longitude]);

    const openDirections = useCallback(() => {
        if (!userLocation) {
            showActionFailed(ERROR_MESSAGES.DIRECTIONS_START_UNKNOWN);
            return;
        }
        const url = getDirectionsUrl(userLocation, { latitude, longitude }, travelMode, id);
        openUrl(url, ERROR_MESSAGES.OPEN_MAPS_FAILED, 'Error opening directions');
    }, [userLocation, latitude, longitude, travelMode, id]);

    return { openAddress, callRestaurant, shareLocation, openDirections };
}
