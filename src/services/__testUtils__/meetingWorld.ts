import { QueryParams } from '../../api/client';
import { Location } from '../../types';
import { FakeGoogleHandlers } from './fakeGoogle';

/**
 * A small fixed world for meeting-search tests. Travel time in minutes between two points is
 * 1000 × their latitude difference, so a venue at latitude 37.835 is 35 min from both the user
 * (37.80) and "Berkeley" (37.87).
 */
export const USER: Location = { latitude: 37.8, longitude: -122.27 };
export const THEM: Location = { latitude: 37.87, longitude: -122.27 };
export const ROAD_MIDPOINT: Location = { latitude: 37.835, longitude: -122.27 };
export const AREA_NAME = 'Rockridge';

export const ADDRESSES: Record<string, Location> = {
    Berkeley: THEM,
    Emeryville: { latitude: 37.83, longitude: -122.28 },
};

export interface VenueFixture {
    id: string;
    displayName: { text: string };
    location: Location;
    rating?: number;
    businessStatus: string;
}

export const venueAt = (id: string, latitude: number, longitude = -122.2701): VenueFixture => ({
    id,
    displayName: { text: id },
    location: { latitude, longitude },
    rating: 4,
    businessStatus: 'OPERATIONAL',
});

export const FAIR = venueAt('fair', 37.835);
export const NEAR_USER = venueAt('near-user', 37.81);
export const NEAR_THEM = venueAt('near-them', 37.86);
export const DEFAULT_VENUES = [NEAR_USER, FAIR, NEAR_THEM];

export const minutesBetween = (a: Location, b: Location): number =>
    Math.round(Math.abs(a.latitude - b.latitude) * 1000);

const parseLocations = (value: QueryParams[string]): Location[] =>
    String(value)
        .split('|')
        .map((pair) => {
            const [latitude, longitude] = pair.split(',').map(Number);
            return { latitude, longitude };
        });

export interface WorldOptions {
    venues?: VenueFixture[];
    /** Venues (by latitude) the second participant cannot reach. */
    unreachableLatitudes?: number[];
}

/** Handlers answering every Google call the meeting search makes, from the fixed world above. */
export function createWorld({ venues = DEFAULT_VENUES, unreachableLatitudes = [] }: WorldOptions = {}): Required<FakeGoogleHandlers> {
    return {
        legacy: (endpoint, params) => {
            if (endpoint === '/geocode/json' && params.latlng) {
                return {
                    status: 'OK',
                    results: [
                        {
                            geometry: { location: { lat: 0, lng: 0 } },
                            address_components: [{ long_name: AREA_NAME, short_name: AREA_NAME, types: ['neighborhood'] }],
                        },
                    ],
                };
            }
            if (endpoint === '/geocode/json') {
                const match = ADDRESSES[String(params.address)];
                return match
                    ? { status: 'OK', results: [{ geometry: { location: { lat: match.latitude, lng: match.longitude } } }] }
                    : { status: 'ZERO_RESULTS', results: [] };
            }
            if (endpoint === '/directions/json') {
                const step = (from: Location, to: Location) => ({
                    distance: { value: 1 },
                    duration: { value: 600 },
                    start_location: { lat: from.latitude, lng: from.longitude },
                    end_location: { lat: to.latitude, lng: to.longitude },
                });
                const total = { text: '20 mins', value: 1200 };
                return {
                    status: 'OK',
                    routes: [{ legs: [{ distance: total, duration: total, steps: [step(USER, ROAD_MIDPOINT), step(ROAD_MIDPOINT, THEM)] }] }],
                };
            }
            if (endpoint === '/distancematrix/json') {
                const origins = parseLocations(params.origins);
                const destinations = parseLocations(params.destinations);
                return {
                    status: 'OK',
                    rows: origins.map((origin, originIndex) => ({
                        elements: destinations.map((destination) => {
                            if (originIndex === 1 && unreachableLatitudes.includes(destination.latitude)) {
                                return { status: 'ZERO_RESULTS' };
                            }
                            const minutes = minutesBetween(origin, destination);
                            return {
                                status: 'OK',
                                duration: { value: minutes * 60, text: `${minutes} mins` },
                                distance: { value: minutes * 1000, text: `${minutes} km` },
                            };
                        }),
                    })),
                };
            }
            return { status: 'INVALID_REQUEST' };
        },
        placesPost: () => ({ places: venues }),
        placesGet: () => ({ id: 'selected', location: ADDRESSES.Emeryville, formattedAddress: 'Emeryville, CA' }),
    };
}
