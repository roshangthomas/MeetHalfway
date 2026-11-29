import { useCallback, useEffect, useRef, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { TRAVEL_MODES } from '../constants/travelModes';
import { PLACE_CATEGORY_LABELS, type PlaceCategory, type TravelMode } from '../types';
import { logger } from '../utils/logger';

export const SEARCH_PREFERENCE_KEYS = {
    TRAVEL_MODE: '@meethalfway/travelMode',
    CATEGORIES: '@meethalfway/categories',
} as const;

const DEFAULT_TRAVEL_MODE: TravelMode = 'driving';
const DEFAULT_CATEGORIES: PlaceCategory[] = ['restaurant'];

const isTravelMode = (value: unknown): value is TravelMode =>
    TRAVEL_MODES.some((mode) => mode === value);

const isPlaceCategory = (value: unknown): value is PlaceCategory =>
    typeof value === 'string' && value in PLACE_CATEGORY_LABELS;

const parseCategories = (raw: string): PlaceCategory[] | null => {
    try {
        const parsed: unknown = JSON.parse(raw);
        if (!Array.isArray(parsed)) return null;
        const categories = parsed.filter(isPlaceCategory);
        return categories.length > 0 ? categories : null;
    } catch {
        return null;
    }
};

export interface SearchPreferences {
    travelMode: TravelMode;
    setTravelMode: (mode: TravelMode) => void;
    categories: PlaceCategory[];
    setCategories: (categories: PlaceCategory[]) => void;
}

/**
 * The travel mode and place categories for a search, remembered across launches.
 * Saved values load once; a choice the user makes first is never overwritten by them.
 */
export function useSearchPreferences(): SearchPreferences {
    const [travelMode, setTravelModeState] = useState<TravelMode>(DEFAULT_TRAVEL_MODE);
    const [categories, setCategoriesState] = useState<PlaceCategory[]>(DEFAULT_CATEGORIES);
    const hasChosenModeRef = useRef(false);
    const hasChosenCategoriesRef = useRef(false);

    useEffect(() => {
        let isMounted = true;
        const load = async () => {
            try {
                const [savedMode, savedCategories] = await Promise.all([
                    AsyncStorage.getItem(SEARCH_PREFERENCE_KEYS.TRAVEL_MODE),
                    AsyncStorage.getItem(SEARCH_PREFERENCE_KEYS.CATEGORIES),
                ]);
                if (!isMounted) return;
                if (!hasChosenModeRef.current && isTravelMode(savedMode)) {
                    setTravelModeState(savedMode);
                }
                const parsedCategories = savedCategories ? parseCategories(savedCategories) : null;
                if (!hasChosenCategoriesRef.current && parsedCategories) {
                    setCategoriesState(parsedCategories);
                }
            } catch (error) {
                logger.warn('Failed to load saved search preferences:', error);
            }
        };
        load();
        return () => {
            isMounted = false;
        };
    }, []);

    const setTravelMode = useCallback((mode: TravelMode) => {
        hasChosenModeRef.current = true;
        setTravelModeState(mode);
        AsyncStorage.setItem(SEARCH_PREFERENCE_KEYS.TRAVEL_MODE, mode).catch((error: unknown) => {
            logger.warn('Failed to save travel mode:', error);
        });
    }, []);

    const setCategories = useCallback((next: PlaceCategory[]) => {
        hasChosenCategoriesRef.current = true;
        setCategoriesState(next);
        AsyncStorage.setItem(SEARCH_PREFERENCE_KEYS.CATEGORIES, JSON.stringify(next)).catch((error: unknown) => {
            logger.warn('Failed to save categories:', error);
        });
    }, []);

    return { travelMode, setTravelMode, categories, setCategories };
}
