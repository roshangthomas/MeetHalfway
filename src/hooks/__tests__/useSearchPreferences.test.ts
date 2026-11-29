import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import { SEARCH_PREFERENCE_KEYS, useSearchPreferences } from '../useSearchPreferences';

const store = async (mode: string | null, categories: string | null) => {
    if (mode !== null) await AsyncStorage.setItem(SEARCH_PREFERENCE_KEYS.TRAVEL_MODE, mode);
    if (categories !== null) await AsyncStorage.setItem(SEARCH_PREFERENCE_KEYS.CATEGORIES, categories);
};

describe('useSearchPreferences', () => {
    beforeEach(async () => {
        await AsyncStorage.clear();
        jest.clearAllMocks();
    });

    it('should default to driving to restaurants when nothing is saved', async () => {
        const { result } = await renderHook(() => useSearchPreferences());

        expect(result.current.travelMode).toBe('driving');
        expect(result.current.categories).toEqual(['restaurant']);
    });

    it('should restore the saved travel mode and categories', async () => {
        await store('walking', JSON.stringify(['cafe', 'park']));

        const { result } = await renderHook(() => useSearchPreferences());

        await waitFor(() => expect(result.current.travelMode).toBe('walking'));
        expect(result.current.categories).toEqual(['cafe', 'park']);
    });

    it('should ignore saved values that are not valid choices', async () => {
        await store('teleport', JSON.stringify(['cafe', 'casino', 7]));

        const { result } = await renderHook(() => useSearchPreferences());

        await waitFor(() => expect(result.current.categories).toEqual(['cafe']));
        expect(result.current.travelMode).toBe('driving');
    });

    it('should keep the default categories when the saved list is unusable', async () => {
        await store(null, '{"not":"a list"}');

        const { result } = await renderHook(() => useSearchPreferences());
        await act(async () => undefined);

        expect(result.current.categories).toEqual(['restaurant']);
    });

    it('should save a new travel mode and categories', async () => {
        const { result } = await renderHook(() => useSearchPreferences());

        await act(async () => {
            result.current.setTravelMode('transit');
            result.current.setCategories(['bar']);
        });

        expect(await AsyncStorage.getItem(SEARCH_PREFERENCE_KEYS.TRAVEL_MODE)).toBe('transit');
        expect(await AsyncStorage.getItem(SEARCH_PREFERENCE_KEYS.CATEGORIES)).toBe(JSON.stringify(['bar']));
        expect(result.current.travelMode).toBe('transit');
        expect(result.current.categories).toEqual(['bar']);
    });

    it('should not let saved values overwrite a choice made while they load', async () => {
        await store('walking', JSON.stringify(['park']));
        let releaseLoad: () => void = () => undefined;
        const realGetItem = AsyncStorage.getItem;
        jest.spyOn(AsyncStorage, 'getItem').mockImplementation(
            (key: string) =>
                new Promise((resolve) => {
                    releaseLoad = () => resolve(realGetItem(key));
                }),
        );

        const { result } = await renderHook(() => useSearchPreferences());
        await act(async () => result.current.setTravelMode('bicycling'));
        await act(async () => releaseLoad());

        expect(result.current.travelMode).toBe('bicycling');
    });
});
