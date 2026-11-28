// ---------------------------------------------------------------------------
// Runtime validation helpers
// ---------------------------------------------------------------------------

type UnknownRecord = Record<string, unknown>;
type Guard<T> = (value: unknown) => value is T;

const isRecord = (value: unknown): value is UnknownRecord =>
    typeof value === 'object' && value !== null && !Array.isArray(value);
const isString = (value: unknown): value is string => typeof value === 'string';
const isNumber = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);
const isArrayOf = <T>(value: unknown, guard: Guard<T>): value is T[] => Array.isArray(value) && value.every(guard);
const isOptional = <T>(value: unknown, guard: Guard<T>): value is T | undefined =>
    value === undefined || guard(value);
const isStringArray = (value: unknown): value is string[] => isArrayOf(value, isString);

// ---------------------------------------------------------------------------
// Legacy web services (maps.googleapis.com): Geocoding, Directions, Distance Matrix
// ---------------------------------------------------------------------------

export interface LatLngLiteral {
    lat: number;
    lng: number;
}

export interface TextValue {
    text: string;
    value: number;
}

export interface AddressComponent {
    long_name: string;
    short_name: string;
    types: string[];
}

export interface GeocodingResult {
    geometry: { location: LatLngLiteral };
    formatted_address?: string;
    address_components?: AddressComponent[];
}

export interface GoogleGeocodingResponse {
    status: string;
    results: GeocodingResult[];
}

export interface DirectionsStep {
    distance: { value: number };
    duration: { value: number };
    start_location: LatLngLiteral;
    end_location: LatLngLiteral;
}

export interface DirectionsLeg {
    distance: TextValue;
    duration: TextValue;
    steps: DirectionsStep[];
}

export interface DirectionsRoute {
    legs: DirectionsLeg[];
    overview_polyline?: { points: string };
}

export interface GoogleDirectionsResponse {
    status: string;
    routes: DirectionsRoute[];
}

export interface DistanceMatrixElement {
    status: string;
    duration?: TextValue;
    distance?: TextValue;
}

export interface DistanceMatrixResponse {
    status: string;
    rows: { elements: DistanceMatrixElement[] }[];
}

const isLatLng = (value: unknown): value is LatLngLiteral =>
    isRecord(value) && isNumber(value.lat) && isNumber(value.lng);
const isTextValue = (value: unknown): value is TextValue =>
    isRecord(value) && isString(value.text) && isNumber(value.value);
const hasNumericValue = (value: unknown): value is { value: number } => isRecord(value) && isNumber(value.value);
const hasStatus = (value: unknown): value is UnknownRecord & { status: string } =>
    isRecord(value) && isString(value.status);

const isAddressComponent = (value: unknown): value is AddressComponent =>
    isRecord(value) && isString(value.long_name) && isString(value.short_name) && isStringArray(value.types);

const isGeocodingResult = (value: unknown): value is GeocodingResult =>
    isRecord(value) &&
    isRecord(value.geometry) &&
    isLatLng(value.geometry.location) &&
    isOptional(value.formatted_address, isString) &&
    isOptional(value.address_components, (v): v is AddressComponent[] => isArrayOf(v, isAddressComponent));

export const isGeocodingResponse = (value: unknown): value is GoogleGeocodingResponse =>
    hasStatus(value) && isArrayOf(value.results, isGeocodingResult);

const isDirectionsStep = (value: unknown): value is DirectionsStep =>
    isRecord(value) &&
    hasNumericValue(value.distance) &&
    hasNumericValue(value.duration) &&
    isLatLng(value.start_location) &&
    isLatLng(value.end_location);

const isDirectionsLeg = (value: unknown): value is DirectionsLeg =>
    isRecord(value) && isTextValue(value.distance) && isTextValue(value.duration) && isArrayOf(value.steps, isDirectionsStep);

const isDirectionsRoute = (value: unknown): value is DirectionsRoute =>
    isRecord(value) &&
    isArrayOf(value.legs, isDirectionsLeg) &&
    isOptional(value.overview_polyline, (v): v is { points: string } => isRecord(v) && isString(v.points));

export const isDirectionsResponse = (value: unknown): value is GoogleDirectionsResponse =>
    hasStatus(value) && isArrayOf(value.routes, isDirectionsRoute);

const isDistanceMatrixElement = (value: unknown): value is DistanceMatrixElement =>
    isRecord(value) &&
    isString(value.status) &&
    isOptional(value.duration, isTextValue) &&
    isOptional(value.distance, isTextValue);

export const isDistanceMatrixResponse = (value: unknown): value is DistanceMatrixResponse =>
    hasStatus(value) &&
    isArrayOf(value.rows, (row): row is { elements: DistanceMatrixElement[] } =>
        isRecord(row) && isArrayOf(row.elements, isDistanceMatrixElement));

// ---------------------------------------------------------------------------
// Places API (New) (places.googleapis.com/v1)
// ---------------------------------------------------------------------------

export interface PlacesLatLng {
    latitude: number;
    longitude: number;
}

export interface LocalizedText {
    text: string;
}

/** A Place resource. Every field is optional because the field mask decides what comes back. */
export interface PlaceResource {
    id?: string;
    displayName?: LocalizedText;
    formattedAddress?: string;
    shortFormattedAddress?: string;
    location?: PlacesLatLng;
    rating?: number;
    userRatingCount?: number;
    priceLevel?: string;
    photos?: { name: string }[];
    types?: string[];
    businessStatus?: string;
    currentOpeningHours?: { openNow?: boolean };
    regularOpeningHours?: { weekdayDescriptions?: string[] };
    nationalPhoneNumber?: string;
    utcOffsetMinutes?: number;
    editorialSummary?: LocalizedText;
}

/** Nearby Search returns `{}` (no `places` key) when nothing matched. */
export interface PlacesNearbyResponse {
    places?: PlaceResource[];
}

export interface AutocompletePlacePrediction {
    placeId: string;
    text: LocalizedText;
}

export interface PlacesAutocompleteResponse {
    suggestions?: { placePrediction?: AutocompletePlacePrediction }[];
}

const isPlacesLatLng = (value: unknown): value is PlacesLatLng =>
    isRecord(value) && isNumber(value.latitude) && isNumber(value.longitude);
const isLocalizedText = (value: unknown): value is LocalizedText => isRecord(value) && isString(value.text);
const isBoolean = (value: unknown): value is boolean => typeof value === 'boolean';
const isPhoto = (value: unknown): value is { name: string } => isRecord(value) && isString(value.name);

export const isPlaceResource = (value: unknown): value is PlaceResource =>
    isRecord(value) &&
    isOptional(value.id, isString) &&
    isOptional(value.displayName, isLocalizedText) &&
    isOptional(value.formattedAddress, isString) &&
    isOptional(value.shortFormattedAddress, isString) &&
    isOptional(value.location, isPlacesLatLng) &&
    isOptional(value.rating, isNumber) &&
    isOptional(value.userRatingCount, isNumber) &&
    isOptional(value.priceLevel, isString) &&
    isOptional(value.photos, (v): v is { name: string }[] => isArrayOf(v, isPhoto)) &&
    isOptional(value.types, isStringArray) &&
    isOptional(value.businessStatus, isString) &&
    isOptional(value.currentOpeningHours, (v): v is { openNow?: boolean } =>
        isRecord(v) && isOptional(v.openNow, isBoolean)) &&
    isOptional(value.regularOpeningHours, (v): v is { weekdayDescriptions?: string[] } =>
        isRecord(v) && isOptional(v.weekdayDescriptions, isStringArray)) &&
    isOptional(value.nationalPhoneNumber, isString) &&
    isOptional(value.utcOffsetMinutes, isNumber) &&
    isOptional(value.editorialSummary, isLocalizedText);

export const isPlacesNearbyResponse = (value: unknown): value is PlacesNearbyResponse =>
    isRecord(value) && isOptional(value.places, (v): v is PlaceResource[] => isArrayOf(v, isPlaceResource));

const isAutocompleteSuggestion = (value: unknown): value is { placePrediction?: AutocompletePlacePrediction } =>
    isRecord(value) &&
    isOptional(value.placePrediction, (v): v is AutocompletePlacePrediction =>
        isRecord(v) && isString(v.placeId) && isLocalizedText(v.text));

export const isPlacesAutocompleteResponse = (value: unknown): value is PlacesAutocompleteResponse =>
    isRecord(value) &&
    isOptional(value.suggestions, (v): v is { placePrediction?: AutocompletePlacePrediction }[] =>
        isArrayOf(v, isAutocompleteSuggestion));

// ---------------------------------------------------------------------------
// Legacy Places web service (being replaced by Places API (New))
// ---------------------------------------------------------------------------

export interface GooglePlacesResponse {
    results: GooglePlaceResult[];
    status: string;
}

export interface GooglePlaceResult {
    place_id: string;
    name: string;
    rating?: number;
    vicinity?: string;
    geometry: {
        location: LatLngLiteral;
    };
    photos?: {
        photo_reference: string;
    }[];
    user_ratings_total?: number;
    price_level?: number;
    types?: string[];
}

export interface GooglePlacesAutocompleteResponse {
    predictions: PlacePrediction[];
    status: string;
}

export interface PlacePrediction {
    description: string;
    place_id: string;
}

export interface GooglePlaceDetailsResponse {
    result: {
        formatted_phone_number?: string;
        opening_hours?: {
            weekday_text?: string[];
        };
        editorial_summary?: {
            overview?: string;
        };
    };
    status: string;
}

export interface GooglePlaceDetailsGeoResponse {
    result: {
        geometry: { location: LatLngLiteral };
        formatted_address: string;
    };
    status: string;
}

const isLegacyPlaceResult = (value: unknown): value is GooglePlaceResult =>
    isRecord(value) &&
    isString(value.place_id) &&
    isString(value.name) &&
    isRecord(value.geometry) &&
    isLatLng(value.geometry.location);

export const isLegacyPlacesResponse = (value: unknown): value is GooglePlacesResponse =>
    hasStatus(value) && isArrayOf(value.results, isLegacyPlaceResult);

export const isLegacyAutocompleteResponse = (value: unknown): value is GooglePlacesAutocompleteResponse =>
    hasStatus(value) &&
    isArrayOf(value.predictions, (p): p is PlacePrediction => isRecord(p) && isString(p.description) && isString(p.place_id));

export const isLegacyPlaceDetailsResponse = (value: unknown): value is GooglePlaceDetailsResponse =>
    hasStatus(value) && isRecord(value.result);

export const isLegacyPlaceDetailsGeoResponse = (value: unknown): value is GooglePlaceDetailsGeoResponse =>
    hasStatus(value) &&
    isRecord(value.result) &&
    isRecord(value.result.geometry) &&
    isLatLng(value.result.geometry.location) &&
    isString(value.result.formatted_address);

export interface TravelInfo {
    distance: string;
    duration: string;
}
