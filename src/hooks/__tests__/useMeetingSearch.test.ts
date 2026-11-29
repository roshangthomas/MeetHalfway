import { act, renderHook } from '@testing-library/react-native';
import { MeetingSearchInput, MeetingSearchResult, searchMeetingPlaces } from '../../services/meetingSearch';
import { useMeetingSearch } from '../useMeetingSearch';

jest.mock('../../services/meetingSearch', () => ({ searchMeetingPlaces: jest.fn() }));

const mockSearch = jest.mocked(searchMeetingPlaces);

const INPUT: MeetingSearchInput = {
    user: { location: { latitude: 1, longitude: 2 }, address: 'Current Location' },
    others: [{ name: 'Them', address: 'Berkeley', placeId: null, sessionToken: null }],
    travelMode: 'driving',
    categories: ['cafe'],
};

const empty = (message: string): MeetingSearchResult => ({ kind: 'empty', message });

/** Each call to searchMeetingPlaces returns a promise the test settles by hand. */
const deferSearches = () => {
    const pending: { resolve: (result: MeetingSearchResult) => void; signal?: AbortSignal }[] = [];
    mockSearch.mockImplementation(
        (_input, options) =>
            new Promise((resolve) => {
                pending.push({ resolve, signal: options?.signal });
            })
    );
    return pending;
};

beforeEach(() => {
    jest.clearAllMocks();
});

describe('useMeetingSearch', () => {
    it('should report searching until the search settles and return its result', async () => {
        const pending = deferSearches();
        const { result } = await renderHook(() => useMeetingSearch());

        let outcome: Promise<MeetingSearchResult | null> | undefined;
        await act(async () => {
            outcome = result.current.search(INPUT);
        });
        expect(result.current.isSearching).toBe(true);

        await act(async () => pending[0].resolve(empty('first')));

        await expect(outcome).resolves.toEqual(empty('first'));
        expect(result.current.isSearching).toBe(false);
    });

    it('should abort a search that a newer search replaces and drop its late result', async () => {
        const pending = deferSearches();
        const { result } = await renderHook(() => useMeetingSearch());

        let first: Promise<MeetingSearchResult | null> | undefined;
        let second: Promise<MeetingSearchResult | null> | undefined;
        await act(async () => {
            first = result.current.search(INPUT);
        });
        await act(async () => {
            second = result.current.search(INPUT);
        });
        expect(pending[0].signal?.aborted).toBe(true);

        await act(async () => pending[0].resolve(empty('stale')));
        await expect(first).resolves.toBeNull();
        expect(result.current.isSearching).toBe(true);

        await act(async () => pending[1].resolve(empty('fresh')));
        await expect(second).resolves.toEqual(empty('fresh'));
        expect(result.current.isSearching).toBe(false);
    });

    it('should abort on cancel, stop searching immediately and drop the late result', async () => {
        const pending = deferSearches();
        const { result } = await renderHook(() => useMeetingSearch());

        let outcome: Promise<MeetingSearchResult | null> | undefined;
        await act(async () => {
            outcome = result.current.search(INPUT);
        });
        await act(async () => result.current.cancel());

        expect(pending[0].signal?.aborted).toBe(true);
        expect(result.current.isSearching).toBe(false);
        await act(async () => pending[0].resolve(empty('late')));
        await expect(outcome).resolves.toBeNull();
    });

    it('should abort the in-flight search on unmount', async () => {
        const pending = deferSearches();
        const { result, unmount } = await renderHook(() => useMeetingSearch());

        await act(async () => {
            void result.current.search(INPUT);
        });
        await unmount();

        expect(pending[0].signal?.aborted).toBe(true);
    });

    it('should pass progress events through to the caller', async () => {
        mockSearch.mockImplementation(async (_input, options) => {
            options?.onProgress?.({ step: 'travelTimes', completed: 0, total: 3 });
            return empty('done');
        });
        const onProgress = jest.fn();
        const { result } = await renderHook(() => useMeetingSearch());

        await act(async () => {
            await result.current.search(INPUT, onProgress);
        });

        expect(onProgress).toHaveBeenCalledWith({ step: 'travelTimes', completed: 0, total: 3 });
    });
});
