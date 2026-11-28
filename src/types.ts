export interface Location {
    latitude: number;
    longitude: number;
}

export interface Participant {
    name: string;
    address: string;
    placeId?: string | null;
    location: Location | null;
    /** Autocomplete session token for `placeId`; ended (and dropped) once the place is resolved. */
    sessionToken?: string | null;
}

/** One participant's journey to a venue. Null fields mean unknown (the API gave no route). */
export interface ParticipantTravel {
    minutes: number | null;
    durationText: string | null;
    distanceMeters: number | null;
    distanceText: string | null;
}

/** Regular weekly hours, Monday first, as Places API (New) returns them. */
export interface OpeningHours {
    weekdayDescriptions: string[];
}

/** A venue as returned by Nearby Search, before travel times and ranking are added. */
export interface PlaceSummary {
    id: string;
    name: string;
    latitude: number;
    longitude: number;
    address: string | null;
    rating: number | null;
    totalRatings: number | null;
    /** 0 = free … 4 = very expensive; null = unknown. */
    priceLevel: number | null;
    types: string[];
    photoUrls: string[];
    isOpenNow: boolean | null;
}

/** Fields only fetched for the detail screen. */
export interface PlaceDetails {
    phoneNumber: string | null;
    openingHours: OpeningHours | null;
    isOpenNow: boolean | null;
    utcOffsetMinutes: number | null;
    editorialSummary: string | null;
}

/**
 * A venue with travel times and ranking. Final shape of `Restaurant`; the screens switch over
 * to it when the UI is wired to the new data layer.
 */
export interface ScoredVenue extends PlaceSummary {
    /** Same order as the participants; index 0 is the user. */
    travel: ParticipantTravel[];
    /** Minutes; null when any travel time is unknown. */
    maxTimeDifference: number | null;
    /** Minutes; null when any travel time is unknown. */
    averageTravelTime: number | null;
    /** Ranking score, higher is better. */
    score: number;
    phoneNumber?: string | null;
    openingHours?: OpeningHours | null;
    utcOffsetMinutes?: number | null;
    editorialSummary?: string | null;
}

export interface Restaurant {
    id: string;
    name: string;
    latitude: number;
    longitude: number;
    rating?: number;
    address?: string;
    distance?: string;
    duration?: string;
    photoUrl?: string;
    photoUrls?: string[];
    totalRatings?: number;
    priceLevel?: number;
    types?: string[];
    travelTimes?: number[];
    distances?: string[];
    durations?: string[];
    maxTimeDifference?: number;
    totalTravelTime?: number;
    fairnessScore?: number;
    score?: number;
    phoneNumber?: string;
    businessHours?: string[];
    editorialSummary?: string;
}

export type TravelMode = 'driving' | 'walking' | 'transit' | 'bicycling';

export type PlaceCategory = 'restaurant' | 'cafe' | 'park' | 'bar' | 'shopping_mall' | 'movie_theater';

export const PLACE_CATEGORY_LABELS: Record<PlaceCategory, string> = {
    restaurant: 'Restaurants',
    cafe: 'Coffee Shops',
    park: 'Parks',
    bar: 'Bars',
    shopping_mall: 'Shopping',
    movie_theater: 'Movies'
};

// Add minimum selection constant
export const MIN_CATEGORIES = 1;
export const MAX_CATEGORIES = Object.keys(PLACE_CATEGORY_LABELS).length;

export type SortOption = 'distance' | 'rating' | 'price' | 'travelTimeDiff';

export type FairnessLevel = 'very-fair' | 'fair' | 'uneven' | 'unknown';

export type RootStackParamList = {
    Home: {
        newLocation?: Location;
        newAddress?: string;
    } | undefined;
    Results: {
        restaurants: Restaurant[];
        participants: Participant[];
        midpointLocation: Location;
        travelMode: TravelMode;
    };
    RestaurantDetail: {
        restaurant: Restaurant;
        participants: Participant[];
        travelMode: TravelMode;
    };
    NoResults: {
        errorMessage?: string;
    };
    ChangeLocation: {
        previousLocation: Location | null;
        previousAddress: string;
        permissionDenied?: boolean;
    };
    LocationPermission: undefined;
}; 