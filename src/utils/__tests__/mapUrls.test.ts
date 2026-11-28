import { Platform } from 'react-native';
import { getDirectionsUrl, getShareMessage, getShareUrl } from '../mapUrls';

const ORIGIN = { latitude: 37.1, longitude: -122.2 };
const DESTINATION = { latitude: 37.5, longitude: -122.6 };

describe('getDirectionsUrl', () => {
    it('should build an Apple Maps URL with the transit flag on iOS', () => {
        jest.replaceProperty(Platform, 'OS', 'ios');
        expect(getDirectionsUrl(ORIGIN, DESTINATION, 'transit')).toBe(
            'http://maps.apple.com/?saddr=37.1,-122.2&daddr=37.5,-122.6&dirflg=r'
        );
    });

    it('should build a Google Maps URL with the place id on Android', () => {
        jest.replaceProperty(Platform, 'OS', 'android');
        expect(getDirectionsUrl(ORIGIN, DESTINATION, 'walking', 'abc')).toBe(
            'https://www.google.com/maps/dir/?api=1&origin=37.1,-122.2&destination=37.5,-122.6&travelmode=walking&destination_place_id=abc'
        );
    });
});

describe('getShareUrl', () => {
    it('should encode the place name in the Apple Maps URL on iOS', () => {
        jest.replaceProperty(Platform, 'OS', 'ios');
        expect(getShareUrl('Cafe & Co', DESTINATION)).toBe(
            'https://maps.apple.com/?q=Cafe%20%26%20Co&ll=37.5,-122.6'
        );
    });

    it('should build a Google Maps search URL on Android', () => {
        jest.replaceProperty(Platform, 'OS', 'android');
        expect(getShareUrl('Cafe', DESTINATION, 'pid')).toBe(
            'https://www.google.com/maps/search/?api=1&query=37.5,-122.6&query_place_id=pid'
        );
    });
});

describe('getShareMessage', () => {
    it('should fall back to "this location" when the address is missing', () => {
        expect(getShareMessage('Cafe', undefined, 'https://x')).toBe(
            'Check out Cafe at this location. https://x'
        );
    });
});
