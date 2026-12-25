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
}

/** A venue with travel times and ranking, as the results and detail screens show it. */
export interface Restaurant extends PlaceSummary {
    /** Same order as the participants; index 0 is the user. */
    travel: ParticipantTravel[];
    /** Minutes; null when any travel time is unknown. */
    maxTimeDifference: number | null;
    /** Minutes; null when any travel time is unknown. */
    averageTravelTime: number | null;
    /** Ranking score, higher is better. */
    score: number;
    // Detail-only fields, filled in by the detail screen.
    phoneNumber?: string | null;
    openingHours?: OpeningHours | null;
    utcOffsetMinutes?: number | null;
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

/** A search needs at least this many place types. */
export const MIN_CATEGORIES = 1;

/** Results sort chips: Best match, Fairest, Top rated. */
export type SortOption = 'recommended' | 'travelTimeDiff' | 'rating';

export type FairnessLevel = 'very-fair' | 'fair' | 'uneven' | 'unknown';

export type RootStackParamList = {
    Home: {
        newLocation?: Location;
        newAddress?: string;
    } | undefined;
    Results: {
        restaurants: Restaurant[];
        /** Found but not measured yet, nearest the midpoint first; "Show more" measures them. */
        moreVenues?: PlaceSummary[];
        participants: Participant[];
        /** The point the venues were searched around. */
        searchCenter: Location;
        travelMode: TravelMode;
        /** Categories searched, for the summary bar; omitted, it shows the travel mode only. */
        categories?: PlaceCategory[];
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