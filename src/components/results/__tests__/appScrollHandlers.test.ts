import type { NativeScrollEvent } from 'react-native';
import { State } from 'react-native-gesture-handler';
import { makeMutable } from 'react-native-reanimated';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import { createAppScrollHandlersHook, shouldKeepAppScroll, useAppScrolledList } from '../appScrollHandlers';

const LOCKED = 0;
const UNLOCKED = 1;

const mockDefaults = {
    handleOnScroll: jest.fn(),
    handleOnBeginDrag: jest.fn(),
    handleOnEndDrag: jest.fn(),
    handleOnMomentumEnd: jest.fn(),
};
const mockSheet = {
    scrollableStatus: LOCKED,
    handleGestureState: State.UNDETERMINED,
    setScrollableState: jest.fn(),
};

jest.mock('@gorhom/bottom-sheet', () => ({
    __esModule: true,
    SCROLLABLE_STATUS: { LOCKED: 0, UNLOCKED: 1, UNDETERMINED: 2 },
    useScrollEventsHandlersDefault: () => mockDefaults,
    useBottomSheetInternal: () => ({
        animatedScrollableStatus: { get: () => mockSheet.scrollableStatus },
        animatedHandleGestureState: { get: () => mockSheet.handleGestureState },
        animatedScrollableState: { set: mockSheet.setScrollableState },
    }),
}));

const scrollEvent = (y: number): NativeScrollEvent => ({
    contentOffset: { x: 0, y },
    contentInset: { top: 0, left: 0, bottom: 0, right: 0 },
    contentSize: { width: 400, height: 2000 },
    layoutMeasurement: { width: 400, height: 700 },
    zoomScale: 1,
});

const renderHandlers = async (isAppScrolling: boolean) => {
    const appScrollRequested = makeMutable(isAppScrolling);
    const contentOffsetY = makeMutable(0);
    const useHandlers = createAppScrollHandlersHook(appScrollRequested);
    // The default handlers are mocked, so the list ref is never read. The library's own
    // types for it don't line up with any ref we can build here (it uses ts-expect-error).
    const { result } = await renderHook(() => useHandlers({ current: null } as never, contentOffsetY));
    return { handlers: result.current, appScrollRequested, contentOffsetY };
};

describe('shouldKeepAppScroll', () => {
    it('should keep an app scroll while the sheet is below its top snap point', () => {
        expect(shouldKeepAppScroll({ isScrollableLocked: true, isAppScrolling: true, isHandleDragging: false })).toBe(true);
    });

    it('should leave user scrolling to the library', () => {
        expect(shouldKeepAppScroll({ isScrollableLocked: true, isAppScrolling: false, isHandleDragging: false })).toBe(false);
    });

    it('should leave scrolling at the top snap point to the library', () => {
        expect(shouldKeepAppScroll({ isScrollableLocked: false, isAppScrolling: true, isHandleDragging: false })).toBe(false);
    });

    it('should leave the list to the library while the sheet is dragged by its handle', () => {
        expect(shouldKeepAppScroll({ isScrollableLocked: true, isAppScrolling: true, isHandleDragging: true })).toBe(false);
    });
});

describe('createAppScrollHandlersHook', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        mockSheet.scrollableStatus = LOCKED;
        mockSheet.handleGestureState = State.UNDETERMINED;
    });

    it('should keep an app scroll below the top snap and hold the list at the new offset', async () => {
        const { handlers, contentOffsetY } = await renderHandlers(true);
        const context = { shouldLockInitialPosition: false, initialContentOffsetY: 0 };

        handlers.handleOnScroll?.(scrollEvent(640), context as never);

        expect(mockDefaults.handleOnScroll).not.toHaveBeenCalled();
        expect(context).toEqual({ shouldLockInitialPosition: true, initialContentOffsetY: 640 });
        expect(contentOffsetY.get()).toBe(640);
        expect(mockSheet.setScrollableState).toHaveBeenCalledTimes(1);
        const update = mockSheet.setScrollableState.mock.calls[0][0];
        expect(update({ type: 2, contentOffsetY: 0, refreshable: false })).toEqual({
            type: 2,
            contentOffsetY: 640,
            refreshable: false,
        });
    });

    it('should record where an app scroll ends instead of resetting it', async () => {
        const { handlers } = await renderHandlers(true);
        const context = { shouldLockInitialPosition: false, initialContentOffsetY: 0 };

        handlers.handleOnMomentumEnd?.(scrollEvent(640), context as never);

        expect(mockDefaults.handleOnMomentumEnd).not.toHaveBeenCalled();
        expect(context.initialContentOffsetY).toBe(640);
    });

    it('should use the library handling for scrolls the app did not start', async () => {
        const { handlers } = await renderHandlers(false);

        handlers.handleOnScroll?.(scrollEvent(120), {} as never);
        handlers.handleOnMomentumEnd?.(scrollEvent(120), {} as never);

        expect(mockDefaults.handleOnScroll).toHaveBeenCalledTimes(1);
        expect(mockDefaults.handleOnMomentumEnd).toHaveBeenCalledTimes(1);
    });

    it('should use the library handling at the top snap point', async () => {
        mockSheet.scrollableStatus = UNLOCKED;
        const { handlers } = await renderHandlers(true);

        handlers.handleOnScroll?.(scrollEvent(120), {} as never);

        expect(mockDefaults.handleOnScroll).toHaveBeenCalledTimes(1);
    });

    it('should hand the list back to the user when they start dragging it', async () => {
        const { handlers, appScrollRequested } = await renderHandlers(true);

        handlers.handleOnBeginDrag?.(scrollEvent(640), {} as never);
        handlers.handleOnScroll?.(scrollEvent(600), {} as never);

        expect(appScrollRequested.get()).toBe(false);
        expect(mockDefaults.handleOnBeginDrag).toHaveBeenCalledTimes(1);
        expect(mockDefaults.handleOnScroll).toHaveBeenCalledTimes(1);
    });

    it('should leave drag-end handling to the library', async () => {
        const { handlers } = await renderHandlers(true);

        expect(handlers.handleOnEndDrag).toBe(mockDefaults.handleOnEndDrag);
    });
});

describe('useAppScrolledList', () => {
    const renderList = async () => {
        const flagWhenScrolled: boolean[] = [];
        const list = {
            scrollToIndex: jest.fn(),
            scrollToOffset: jest.fn(),
        };
        const { result } = await renderHook(() => useAppScrolledList({ current: list }));
        list.scrollToIndex.mockImplementation(() => flagWhenScrolled.push(result.current.appScrollRequested.get()));
        list.scrollToOffset.mockImplementation(() => flagWhenScrolled.push(result.current.appScrollRequested.get()));
        return { result, list, flagWhenScrolled };
    };

    it('should scroll a row to the top of the list only after flagging the scroll as the app’s', async () => {
        const { result, list, flagWhenScrolled } = await renderList();

        await act(async () => result.current.scrollToRow(7));

        await waitFor(() => expect(list.scrollToIndex).toHaveBeenCalledWith({ index: 7, animated: true, viewPosition: 0 }));
        expect(flagWhenScrolled).toEqual([true]);
    });

    it('should jump back to the top as an app scroll', async () => {
        const { result, list, flagWhenScrolled } = await renderList();

        await act(async () => result.current.scrollToTop());

        await waitFor(() => expect(list.scrollToOffset).toHaveBeenCalledWith({ offset: 0, animated: false }));
        expect(flagWhenScrolled).toEqual([true]);
    });

    it('should keep the same handlers hook across renders, as the list calls it as a hook', async () => {
        const { result, rerender } = await renderHook(() => useAppScrolledList({ current: null }));
        const first = result.current.scrollEventsHandlersHook;

        await rerender(undefined);

        expect(result.current.scrollEventsHandlersHook).toBe(first);
    });
});
