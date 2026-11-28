import * as Location from 'expo-location';
import { Location as LocationType, PlaceCategory, Restaurant, TravelMode } from '../types';
import { ERROR_MESSAGES, SEARCH_RADIUS, MAX_RESULTS } from '../constants';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
    GooglePlaceResult,
    isDirectionsResponse,
    isGeocodingResponse,
    isLegacyPlacesResponse,
} from '../types/api';
import { logger, isKnownErrorMessage, buildPhotoUrl } from '../utils';
import { googleMapsClient, ENDPOINTS, CACHE_TTL } from '../api/client';
import {
    getBatchTravelInfo,
    VenueLocation,
    BatchTravelResult,
} from './distanceMatrix';

export type LocationPermissionStatus = 'granted' | 'denied' | 'limited' | 'pending';

interface AndroidForegroundPermission {
    android?: {
        accuracy?: 'fine' | 'coarse';
    };
}

export const checkPreciseLocationPermission = async (): Promise<LocationPermissionStatus> => {
    const { status } = await Location.requestForegroundPermissionsAsync();

    if (status !== 'granted') {
        return 'denied';
    }

    if (Platform.OS === 'android') {
        try {
            const permissions = await Location.getForegroundPermissionsAsync();
            const androidPermissions = permissions as unknown as AndroidForegroundPermission;
            const accuracy = androidPermissions.android?.accuracy;

            if (accuracy && accuracy !== 'fine') {
                return 'limited';
            }
        } catch (error) {
            logger.error('Error checking precise location permission:', error);
            return 'limited';
        }
    }

    return 'granted';
};

export const getLastKnownLocation = async (): Promise<LocationType | null> => {
    try {
        const lastKnown = await Location.getLastKnownPositionAsync();
        if (lastKnown) {
            return {
                latitude: lastKnown.coords.latitude,
                longitude: lastKnown.coords.longitude,
            };
        }
        return null;
    } catch (error) {
        logger.warn('Could not get last known location:', error);
        return null;
    }
};

const LOCATION_CACHE_KEY = '@meethalfway/lastLocation';
const LOCATION_CACHE_MAX_AGE_MS = 24 * 60 * 60 * 1000; // 24 hours

export const saveLocationToCache = async (location: LocationType): Promise<void> => {
    try {
        await AsyncStorage.setItem(
            LOCATION_CACHE_KEY,
            JSON.stringify({ ...location, timestamp: Date.now() })
        );
    } catch (error) {
        logger.warn('Failed to save location to cache:', error);
    }
};

export const getLocationFromCache = async (): Promise<LocationType | null> => {
    try {
        const raw = await AsyncStorage.getItem(LOCATION_CACHE_KEY);
        if (!raw) return null;

        const cached = JSON.parse(raw) as { latitude: number; longitude: number; timestamp: number };
        if (Date.now() - cached.timestamp > LOCATION_CACHE_MAX_AGE_MS) {
            return null;
        }
        return { latitude: cached.latitude, longitude: cached.longitude };
    } catch (error) {
        logger.warn('Failed to read location from cache:', error);
        return null;
    }
};

export const getCurrentLocation = async (
    preCheckedPermission?: LocationPermissionStatus,
    preferCached: boolean = false,
    timeoutMs: number = 10000
): Promise<LocationType> => {
    const permissionStatus = preCheckedPermission ?? await checkPreciseLocationPermission();

    if (permissionStatus === 'denied') {
        throw new Error(ERROR_MESSAGES.LOCATION_PERMISSION_DENIED);
    }

    try {
        if (preferCached) {
            const cachedLocation = await getLastKnownLocation();
            if (cachedLocation) {
                logger.info('Using cached location for faster startup');
                return cachedLocation;
            }
        }

        const accuracy = permissionStatus === 'limited' && Platform.OS === 'android'
            ? Location.Accuracy.Low
            : Location.Accuracy.Balanced;

        if (permissionStatus === 'limited' && Platform.OS === 'android') {
            logger.warn(ERROR_MESSAGES.LOCATION_PRECISION_LIMITED);
        }

        const timeoutPromise = new Promise<never>((_, reject) => {
            setTimeout(() => reject(new Error(ERROR_MESSAGES.LOCATION_TIMEOUT)), timeoutMs);
        });

        const location = await Promise.race([
            Location.getCurrentPositionAsync({ accuracy }),
            timeoutPromise,
        ]);

        const result: LocationType = {
            latitude: location.coords.latitude,
            longitude: location.coords.longitude,
        };

        saveLocationToCache(result).catch(() => {});

        return result;
    } catch (error) {
        if (error instanceof Error && error.message === ERROR_MESSAGES.LOCATION_TIMEOUT) {
            throw error;
        }
        logger.error('Error getting current location:', error);
        throw new Error(ERROR_MESSAGES.USER_LOCATION_UNAVAILABLE);
    }
};

export const geocodeAddress = async (address: string): Promise<LocationType> => {
    try {
        const response = await googleMapsClient.get(
            ENDPOINTS.geocode,
            { address },
            isGeocodingResponse,
            { cacheTTL: CACHE_TTL.GEOCODE }
        );

        if (response.status === 'ZERO_RESULTS') {
            throw new Error(ERROR_MESSAGES.PARTNER_LOCATION_INVALID);
        }

        if (response.status === 'REQUEST_DENIED') {
            throw new Error(ERROR_MESSAGES.API_KEY_INVALID);
        }

        if (response.status === 'OVER_QUERY_LIMIT') {
            throw new Error(ERROR_MESSAGES.API_QUOTA_EXCEEDED);
        }

        if (response.status !== 'OK' || response.results.length === 0) {
            throw new Error(ERROR_MESSAGES.GEOCODING_FAILED);
        }

        const { lat, lng } = response.results[0].geometry.location;
        return { latitude: lat, longitude: lng };
    } catch (error: unknown) {
        logger.error('Geocoding error:', error);

        if (error instanceof Error && isKnownErrorMessage(error.message)) {
            throw error;
        }

        throw new Error(ERROR_MESSAGES.GEOCODING_FAILED);
    }
};

export const calculateMidpoint = (locations: LocationType[]): LocationType => {
    const lat = locations.reduce((s, l) => s + l.latitude, 0) / locations.length;
    const lng = locations.reduce((s, l) => s + l.longitude, 0) / locations.length;
    return { latitude: lat, longitude: lng };
};

export const calculateRoadMidpoint = async (
    locations: LocationType[]
): Promise<LocationType> => {
    // Road midpoint only makes sense for 2 points; for 3+ use geometric centroid
    if (locations.length !== 2) {
        return calculateMidpoint(locations);
    }

    const [locationA, locationB] = locations;
    try {
        const response = await googleMapsClient.get(
            ENDPOINTS.directions,
            {
                origin: `${locationA.latitude},${locationA.longitude}`,
                destination: `${locationB.latitude},${locationB.longitude}`,
            },
            isDirectionsResponse,
            { cacheTTL: CACHE_TTL.DIRECTIONS }
        );

        if (!response.routes || response.routes.length === 0) {
            logger.error('No route found between locations');
            throw new Error(ERROR_MESSAGES.ROUTE_NOT_FOUND);
        }

        const route = response.routes[0];
        const legs = route.legs[0];
        const steps = legs.steps;

        const totalDistance = legs.distance.value;
        const halfDistance = totalDistance / 2;

        let distanceCovered = 0;
        for (let i = 0; i < steps.length; i++) {
            const step = steps[i];
            const stepDistance = step.distance.value;

            if (distanceCovered + stepDistance >= halfDistance) {
                const remainingDistance = halfDistance - distanceCovered;
                const ratio = remainingDistance / stepDistance;

                const startLat = step.start_location.lat;
                const startLng = step.start_location.lng;
                const endLat = step.end_location.lat;
                const endLng = step.end_location.lng;

                return {
                    latitude: startLat + (endLat - startLat) * ratio,
                    longitude: startLng + (endLng - startLng) * ratio
                };
            }

            distanceCovered += stepDistance;
        }

        logger.warn('Could not find exact road midpoint, falling back to simple midpoint');
        return calculateMidpoint(locations);
    } catch (error) {
        logger.error('Error calculating road midpoint:', error);
        return calculateMidpoint(locations);
    }
};

const searchNearbyVenues = async (
    location: LocationType,
    radius: number,
    types: string
): Promise<GooglePlaceResult[]> => {
    try {
        const response = await googleMapsClient.get(
            ENDPOINTS.placesNearby,
            {
                location: `${location.latitude},${location.longitude}`,
                radius,
                type: types,
            },
            isLegacyPlacesResponse,
            { cacheTTL: CACHE_TTL.PLACES_NEARBY }
        );

        if (response.status !== 'OK' || !response.results) {
            return [];
        }

        return response.results;
    } catch (error) {
        logger.error('Error searching for nearby venues:', error);
        return [];
    }
};

export const findOptimalMeetingPlaces = async (
    locations: LocationType[],
    travelMode: TravelMode,
    categories: PlaceCategory[],
    maxResults: number = 20
): Promise<Restaurant[]> => {
    try {
        let midpoint: LocationType;
        try {
            midpoint = await findPracticalMidpoint(locations, travelMode);
        } catch (error) {
            logger.warn('Practical midpoint calculation failed, falling back to simple midpoint', error);
            midpoint = calculateMidpoint(locations);
        }

        let allVenues: Restaurant[] = [];

        for (const category of categories) {
            try {
                const response = await googleMapsClient.get(
                    ENDPOINTS.placesNearby,
                    {
                        location: `${midpoint.latitude},${midpoint.longitude}`,
                        radius: SEARCH_RADIUS.DEFAULT,
                        type: category,
                    },
                    isLegacyPlacesResponse,
                    { cacheTTL: CACHE_TTL.PLACES_NEARBY }
                );

                if (!response.results || response.results.length === 0) {
                    continue;
                }

                const venues: Restaurant[] = response.results.map((place) => ({
                    id: place.place_id,
                    name: place.name,
                    rating: place.rating || 0,
                    address: place.vicinity || 'Address not available',
                    latitude: place.geometry.location.lat,
                    longitude: place.geometry.location.lng,
                    photoUrl: place.photos?.[0]
                        ? buildPhotoUrl(place.photos[0].photo_reference)
                        : undefined,
                    totalRatings: place.user_ratings_total || 0,
                    priceLevel: place.price_level || 0,
                    types: place.types || [],
                }));

                allVenues = [...allVenues, ...venues];
            } catch (error) {
                logger.error(`Error searching for ${category}:`, error);
            }
        }

        allVenues = allVenues.filter((venue, index, self) =>
            index === self.findIndex((v) => v.id === venue.id)
        );

        if (allVenues.length === 0) {
            throw new Error('No venues found near the midpoint');
        }

        const venueLocations: VenueLocation[] = allVenues.map((venue) => ({
            id: venue.id,
            latitude: venue.latitude,
            longitude: venue.longitude,
        }));

        logger.info(`Fetching batch travel info for ${venueLocations.length} venues`);
        const travelResults = await getBatchTravelInfo(
            locations,
            venueLocations,
            travelMode
        );

        const travelMap = new Map<string, BatchTravelResult>();
        travelResults.forEach((result) => {
            travelMap.set(result.venueId, result);
        });

        const venuesWithTravelInfo = allVenues.map((venue) => {
            const travel = travelMap.get(venue.id);

            if (!travel) {
                return {
                    ...venue,
                    travelTimes: locations.map(() => 9999),
                    distances: locations.map(() => 'Unknown'),
                    durations: locations.map(() => 'Unknown'),
                    maxTimeDifference: 9999,
                    totalTravelTime: 9999,
                    fairnessScore: 0,
                    score: 0,
                    distance: 'Unknown',
                    duration: 'Unknown',
                };
            }

            const maxTime = Math.max(...travel.travelTimes);
            const minTime = Math.min(...travel.travelTimes);
            const maxTimeDifference = maxTime - minTime;
            const totalTravelTime = travel.travelTimes.reduce((a, b) => a + b, 0);

            const fairnessScore = 100 - Math.min(maxTimeDifference, 100);
            const ratingScore = (venue.rating || 3) * 20;
            const totalTimeScore = 100 - Math.min(totalTravelTime / locations.length, 100);

            const score = (fairnessScore * 0.5) + (ratingScore * 0.3) + (totalTimeScore * 0.2);

            return {
                ...venue,
                travelTimes: travel.travelTimes,
                distances: travel.distances,
                durations: travel.durations,
                maxTimeDifference,
                totalTravelTime,
                fairnessScore,
                score,
                distance: travel.distances[0],
                duration: travel.durations[0],
            };
        });

        venuesWithTravelInfo.sort((a, b) => b.score - a.score);

        return venuesWithTravelInfo.slice(0, maxResults);
    } catch (error) {
        logger.error('Error finding optimal meeting places:', error);
        throw error;
    }
};

export const findPracticalMidpoint = async (
    locations: LocationType[],
    travelMode: TravelMode = 'driving'
): Promise<LocationType> => {
    try {
        let roadMidpoint: LocationType;
        try {
            roadMidpoint = await calculateRoadMidpoint(locations);
        } catch (error) {
            logger.warn('Road midpoint calculation failed, falling back to simple midpoint', error);
            roadMidpoint = calculateMidpoint(locations);
        }

        const venueTypes = [
            'restaurant', 'cafe', 'bar', 'shopping_mall', 'department_store',
            'supermarket', 'bakery', 'library', 'park', 'book_store'
        ].join('|');

        let venues: GooglePlaceResult[] = [];
        const searchRadii = SEARCH_RADIUS.EXPANDED;

        for (const radius of searchRadii) {
            venues = await searchNearbyVenues(roadMidpoint, radius, venueTypes);
            if (venues.length > 0) {
                break;
            }
        }

        if (venues.length === 0) {
            return roadMidpoint;
        }

        const limitedVenues = venues.slice(0, MAX_RESULTS.VENUES_FOR_MIDPOINT);

        const venueLocations: VenueLocation[] = limitedVenues.map((venue) => ({
            id: venue.place_id,
            latitude: venue.geometry.location.lat,
            longitude: venue.geometry.location.lng,
        }));

        const travelResults = await getBatchTravelInfo(
            locations,
            venueLocations,
            travelMode
        );

        const scoredVenues = limitedVenues.map((venue, index) => {
            const travel = travelResults[index];
            const venueLocation: LocationType = {
                latitude: venue.geometry.location.lat,
                longitude: venue.geometry.location.lng,
            };

            const maxTime = Math.max(...travel.travelTimes);
            const minTime = Math.min(...travel.travelTimes);
            const timeDifference = maxTime - minTime;
            const totalTravelTime = travel.travelTimes.reduce((a, b) => a + b, 0);

            const rating = venue.rating || 3;
            const userRatingsTotal = venue.user_ratings_total || 0;

            const isOnMajorRoad = venue.types?.some((type: string) =>
                ['route', 'street_address', 'point_of_interest'].includes(type)
            ) || false;

            const fairnessScore = 100 - Math.min(timeDifference, 100);
            const travelTimeScore = 100 - Math.min(totalTravelTime / locations.length, 100);
            const qualityScore = Math.min((rating * 20) * (Math.min(userRatingsTotal, 100) / 100), 100);
            const accessibilityScore = isOnMajorRoad ? 100 : 50;

            const totalScore = (
                (fairnessScore * 0.35) +
                (travelTimeScore * 0.30) +
                (qualityScore * 0.25) +
                (accessibilityScore * 0.10)
            );

            return {
                location: venueLocation,
                name: venue.name,
                score: totalScore,
            };
        });

        scoredVenues.sort((a, b) => b.score - a.score);

        return scoredVenues.length > 0 ? scoredVenues[0].location : roadMidpoint;
    } catch (error) {
        logger.error('Error finding practical midpoint:', error);
        return calculateMidpoint(locations);
    }
};
