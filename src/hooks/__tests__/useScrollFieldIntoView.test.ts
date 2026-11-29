import { Dimensions } from 'react-native';
import type { ScrollViewInstance, ViewInstance } from 'react-native';
import { act, renderHook } from '@testing-library/react-native';
import { useScrollFieldIntoView } from '../useScrollFieldIntoView';

type MeasureCallback = (x: number, y: number, width: number, height: number) => void;

/** Points the hook's refs at stand-ins: a field at window y `fieldY` and a ScrollView that records scrolls. */
function attachViews(result: { current: ReturnType<typeof useScrollFieldIntoView> }, fieldY: number) {
    const scrollTo = jest.fn();
    const field: Pick<ViewInstance, 'measureInWindow'> = {
        measureInWindow: (callback: MeasureCallback) => callback(0, fieldY, 300, 44),
    };
    const scrollView: Pick<ScrollViewInstance, 'scrollTo'> = { scrollTo };
    Object.assign(result.current.fieldRef, { current: field });
    Object.assign(result.current.scrollViewRef, { current: scrollView });
    return scrollTo;
}

const windowHeight = () => Dimensions.get('window').height;

beforeEach(() => {
    jest.useFakeTimers();
});

afterEach(() => {
    jest.useRealTimers();
});

describe('useScrollFieldIntoView', () => {
    it('should scroll the field to a fifth of the window height once the keyboard has had time to open', async () => {
        const { result } = await renderHook(() => useScrollFieldIntoView());
        const fieldY = windowHeight() * 0.6;
        const scrollTo = attachViews(result, fieldY);

        await act(async () => result.current.scrollFieldIntoView());
        expect(scrollTo).not.toHaveBeenCalled();
        await act(async () => jest.advanceTimersByTime(300));

        expect(scrollTo).toHaveBeenCalledWith({ y: fieldY - windowHeight() * 0.2, animated: true });
    });

    it('should not scroll past the top when the field is already high on the screen', async () => {
        const { result } = await renderHook(() => useScrollFieldIntoView());
        const scrollTo = attachViews(result, 10);

        await act(async () => result.current.scrollFieldIntoView());
        await act(async () => jest.advanceTimersByTime(300));

        expect(scrollTo).toHaveBeenCalledWith({ y: 0, animated: true });
    });

    it('should scroll once for repeated focus events', async () => {
        const { result } = await renderHook(() => useScrollFieldIntoView());
        const scrollTo = attachViews(result, windowHeight() * 0.6);

        await act(async () => {
            result.current.scrollFieldIntoView();
            result.current.scrollFieldIntoView();
        });
        await act(async () => jest.advanceTimersByTime(300));

        expect(scrollTo).toHaveBeenCalledTimes(1);
    });

    it('should cancel a pending scroll when the screen unmounts', async () => {
        const { result, unmount } = await renderHook(() => useScrollFieldIntoView());
        const scrollTo = attachViews(result, windowHeight() * 0.6);
        await act(async () => result.current.scrollFieldIntoView());

        await unmount();
        jest.advanceTimersByTime(300);

        expect(scrollTo).not.toHaveBeenCalled();
    });
});
