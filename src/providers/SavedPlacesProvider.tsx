import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { logger } from '../utils/logger';

const SAVED_KEY = 'meethalfway_saved_places';

export interface SavedPlacesContextValue {
    savedIds: ReadonlySet<string>;
    isSaved: (id: string) => boolean;
    toggleSaved: (id: string) => void;
    isLoaded: boolean;
}

const SavedPlacesContext = createContext<SavedPlacesContextValue | null>(null);

const isIdList = (value: unknown): value is string[] =>
    Array.isArray(value) && value.every((item) => typeof item === 'string');

const parseStoredIds = (json: string | null): string[] => {
    if (!json) return [];
    try {
        const parsed: unknown = JSON.parse(json);
        if (isIdList(parsed)) return parsed;
        logger.warn('Ignoring saved places data that is not a list of ids');
    } catch (error) {
        logger.warn('Failed to parse saved places data:', error);
    }
    return [];
};

const persistIds = (ids: ReadonlySet<string>): void => {
    AsyncStorage.setItem(SAVED_KEY, JSON.stringify([...ids])).catch((error: unknown) => {
        logger.warn('Failed to persist saved places:', error);
    });
};

interface SavedPlacesProviderProps {
    children: React.ReactNode;
}

/**
 * Single owner of the saved-places set, so every heart in the app reads and writes the same state.
 * Toggles made before storage has loaded are remembered as the user's intent and applied on top of
 * the stored ids, never overwriting them.
 */
export const SavedPlacesProvider: React.FC<SavedPlacesProviderProps> = ({ children }) => {
    const [savedIds, setSavedIds] = useState<ReadonlySet<string>>(() => new Set());
    const [isLoaded, setIsLoaded] = useState(false);
    // Mirrors of state for use inside callbacks, so persistence happens outside state updaters.
    const savedIdsRef = useRef<ReadonlySet<string>>(savedIds);
    const isLoadedRef = useRef(false);
    // id -> desired saved state, for toggles made before the stored ids arrived.
    const pendingIntentRef = useRef(new Map<string, boolean>());

    useEffect(() => {
        let isActive = true;
        const load = async () => {
            let stored: string[] = [];
            try {
                stored = parseStoredIds(await AsyncStorage.getItem(SAVED_KEY));
            } catch (error) {
                logger.warn('Failed to load saved places:', error);
            }
            if (!isActive) return;

            const merged = new Set(stored);
            const pending = pendingIntentRef.current;
            pending.forEach((shouldSave, id) => {
                if (shouldSave) merged.add(id);
                else merged.delete(id);
            });
            const hadPendingToggles = pending.size > 0;
            pending.clear();

            savedIdsRef.current = merged;
            isLoadedRef.current = true;
            setSavedIds(merged);
            setIsLoaded(true);
            if (hadPendingToggles) persistIds(merged);
        };
        load();
        return () => {
            isActive = false;
        };
    }, []);

    const toggleSaved = useCallback((id: string) => {
        const next = new Set(savedIdsRef.current);
        const shouldSave = !next.has(id);
        if (shouldSave) next.add(id);
        else next.delete(id);

        savedIdsRef.current = next;
        setSavedIds(next);

        if (isLoadedRef.current) {
            persistIds(next);
        } else {
            pendingIntentRef.current.set(id, shouldSave);
        }
    }, []);

    const isSaved = useCallback((id: string) => savedIds.has(id), [savedIds]);

    const value = useMemo<SavedPlacesContextValue>(
        () => ({ savedIds, isSaved, toggleSaved, isLoaded }),
        [savedIds, isSaved, toggleSaved, isLoaded]
    );

    return <SavedPlacesContext.Provider value={value}>{children}</SavedPlacesContext.Provider>;
};

export function useSavedPlaces(): SavedPlacesContextValue {
    const context = useContext(SavedPlacesContext);
    if (!context) {
        throw new Error('useSavedPlaces must be used inside SavedPlacesProvider');
    }
    return context;
}
