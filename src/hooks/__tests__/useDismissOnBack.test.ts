import { BackHandler } from 'react-native';
import { renderHook } from '@testing-library/react-native';
import { useDismissOnBack } from '../useDismissOnBack';

type BackPressHandler = Parameters<typeof BackHandler.addEventListener>[1];

const BACK_PRESS = { type: 'hardwareBackPress', timeStamp: 0 };

/** Captures hardware-back subscriptions; BackHandler is a no-op in the iOS test environment. */
const captureBackHandler = () => {
    const remove = jest.fn();
    const handlers: BackPressHandler[] = [];
    jest.spyOn(BackHandler, 'addEventListener').mockImplementation((_event, handler) => {
        handlers.push(handler);
        return { remove };
    });
    return { handlers, remove };
};

describe('useDismissOnBack', () => {
    afterEach(() => {
        jest.restoreAllMocks();
    });

    it('should not listen for the back button while nothing is open', async () => {
        const { handlers } = captureBackHandler();

        await renderHook(() => useDismissOnBack(false, jest.fn()));

        expect(handlers).toHaveLength(0);
    });

    it('should dismiss and consume the back press while open', async () => {
        const { handlers } = captureBackHandler();
        const dismiss = jest.fn();

        await renderHook(() => useDismissOnBack(true, dismiss));

        expect(handlers).toHaveLength(1);
        expect(handlers[0](BACK_PRESS)).toBe(true);
        expect(dismiss).toHaveBeenCalledTimes(1);
    });

    it('should stop listening once closed', async () => {
        const { remove } = captureBackHandler();
        const { rerender } = await renderHook(({ isOpen }: { isOpen: boolean }) => useDismissOnBack(isOpen, jest.fn()), {
            initialProps: { isOpen: true },
        });

        await rerender({ isOpen: false });

        expect(remove).toHaveBeenCalledTimes(1);
    });

    it('should stop listening when unmounted', async () => {
        const { remove } = captureBackHandler();
        const { unmount } = await renderHook(() => useDismissOnBack(true, jest.fn()));

        await unmount();

        expect(remove).toHaveBeenCalledTimes(1);
    });
});
