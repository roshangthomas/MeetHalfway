import React from 'react';
import { Pressable, Text } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react-native';
import { SavedPlacesProvider, useSavedPlaces } from '../SavedPlacesProvider';
import { useSavedPlaces as useSavedPlacesFromHooks } from '../../hooks/useSavedPlaces';
import { logger } from '../../utils/logger';

const SAVED_KEY = 'meethalfway_saved_places';

const SaveButton = ({ placeId, label }: { placeId: string; label: string }) => {
    const { isSaved, toggleSaved } = useSavedPlaces();
    return (
        <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={() => toggleSaved(placeId)}>
            <Text>{isSaved(placeId) ? `${label}: saved` : `${label}: not saved`}</Text>
        </Pressable>
    );
};

async function readStoredIds(): Promise<string[]> {
    const json = await AsyncStorage.getItem(SAVED_KEY);
    return json ? JSON.parse(json) : [];
}

function deferred<T>() {
    let resolve: (value: T) => void = () => undefined;
    const promise = new Promise<T>((res) => {
        resolve = res;
    });
    return { promise, resolve };
}

beforeEach(async () => {
    jest.restoreAllMocks();
    await AsyncStorage.clear();
});

describe('SavedPlacesProvider', () => {
    it('should update every consumer when one of them toggles a place', async () => {
        await render(
            <SavedPlacesProvider>
                <SaveButton placeId="cafe-1" label="List heart" />
                <SaveButton placeId="cafe-1" label="Detail heart" />
            </SavedPlacesProvider>
        );
        await screen.findByText('List heart: not saved');

        await fireEvent.press(screen.getByRole('button', { name: 'List heart' }));

        expect(screen.getByText('List heart: saved')).toBeOnTheScreen();
        expect(screen.getByText('Detail heart: saved')).toBeOnTheScreen();
    });

    it('should keep a saved place when the screen that saved it unmounts and another mounts', async () => {
        const ListToDetail = ({ showDetail }: { showDetail: boolean }) => (
            <SavedPlacesProvider>
                {showDetail ? <SaveButton placeId="cafe-1" label="Detail heart" /> : <SaveButton placeId="cafe-1" label="List heart" />}
            </SavedPlacesProvider>
        );
        const { rerender } = await render(<ListToDetail showDetail={false} />);
        await screen.findByText('List heart: not saved');
        await fireEvent.press(screen.getByRole('button', { name: 'List heart' }));

        await rerender(<ListToDetail showDetail />);
        expect(screen.getByText('Detail heart: saved')).toBeOnTheScreen();
        await rerender(<ListToDetail showDetail={false} />);

        expect(screen.getByText('List heart: saved')).toBeOnTheScreen();
        expect(await readStoredIds()).toEqual(['cafe-1']);
    });

    it('should load ids persisted by a previous session', async () => {
        await AsyncStorage.setItem(SAVED_KEY, JSON.stringify(['cafe-1']));

        await render(
            <SavedPlacesProvider>
                <SaveButton placeId="cafe-1" label="Heart" />
            </SavedPlacesProvider>
        );

        expect(await screen.findByText('Heart: saved')).toBeOnTheScreen();
    });

    it('should merge a toggle made before storage finishes loading with the stored ids', async () => {
        await AsyncStorage.setItem(SAVED_KEY, JSON.stringify(['a', 'b']));
        const pendingRead = deferred<string | null>();
        const realGetItem = AsyncStorage.getItem;
        jest.spyOn(AsyncStorage, 'getItem').mockImplementationOnce(() => pendingRead.promise);

        const { result } = await renderHook(() => useSavedPlaces(), { wrapper: SavedPlacesProvider });
        expect(result.current.isLoaded).toBe(false);

        await act(async () => result.current.toggleSaved('c'));
        await act(async () => pendingRead.resolve(await realGetItem(SAVED_KEY)));

        await waitFor(() => expect(result.current.isLoaded).toBe(true));
        expect([...result.current.savedIds].sort()).toEqual(['a', 'b', 'c']);
        expect((await readStoredIds()).sort()).toEqual(['a', 'b', 'c']);
    });

    it('should keep the user intent when a stored id is toggled off before loading completes', async () => {
        await AsyncStorage.setItem(SAVED_KEY, JSON.stringify(['a']));
        const pendingRead = deferred<string | null>();
        const realGetItem = AsyncStorage.getItem;
        jest.spyOn(AsyncStorage, 'getItem').mockImplementationOnce(() => pendingRead.promise);

        const { result } = await renderHook(() => useSavedPlaces(), { wrapper: SavedPlacesProvider });
        // The UI showed 'a' as not saved yet, so the user's tap means "save it".
        await act(async () => result.current.toggleSaved('a'));
        await act(async () => pendingRead.resolve(await realGetItem(SAVED_KEY)));

        await waitFor(() => expect(result.current.isLoaded).toBe(true));
        expect([...result.current.savedIds]).toEqual(['a']);
    });

    it('should persist the new value outside the state updater exactly once per toggle', async () => {
        const { result } = await renderHook(() => useSavedPlaces(), { wrapper: SavedPlacesProvider });
        await waitFor(() => expect(result.current.isLoaded).toBe(true));
        const setItem = jest.spyOn(AsyncStorage, 'setItem');
        setItem.mockClear();

        await act(async () => result.current.toggleSaved('x'));
        await act(async () => result.current.toggleSaved('y'));

        expect(setItem).toHaveBeenCalledTimes(2);
        expect(setItem).toHaveBeenLastCalledWith(SAVED_KEY, JSON.stringify(['x', 'y']));
        expect(result.current.isSaved('x')).toBe(true);
    });

    it('should ignore stored data that is not a list of ids', async () => {
        const warn = jest.spyOn(logger, 'warn').mockImplementation(() => undefined);
        await AsyncStorage.setItem(SAVED_KEY, JSON.stringify({ not: 'a list' }));

        const { result } = await renderHook(() => useSavedPlaces(), { wrapper: SavedPlacesProvider });

        await waitFor(() => expect(result.current.isLoaded).toBe(true));
        expect(result.current.savedIds.size).toBe(0);
        expect(warn).toHaveBeenCalled();
    });

    it('should be the same hook that src/hooks/useSavedPlaces re-exports', () => {
        expect(useSavedPlacesFromHooks).toBe(useSavedPlaces);
    });
});
