import { act, renderHook } from '@testing-library/react-native';
import { MARKER_SETTLE_MS } from '../mapMarkerStyles';
import { useMarkerViewTracking } from '../useMarkerViewTracking';

interface Props {
    visualKey: string;
    isAnimating: boolean;
}

const renderTracking = (initialProps: Props) =>
    renderHook(({ visualKey, isAnimating }: Props) => useMarkerViewTracking(visualKey, isAnimating), {
        initialProps,
    });

describe('useMarkerViewTracking', () => {
    beforeEach(() => {
        jest.useFakeTimers();
    });

    afterEach(() => {
        jest.useRealTimers();
    });

    it('should track view changes until the marker has had time to draw', async () => {
        const { result } = await renderTracking({ visualKey: 'a', isAnimating: false });
        expect(result.current).toBe(true);

        await act(async () => {
            jest.advanceTimersByTime(MARKER_SETTLE_MS);
        });

        expect(result.current).toBe(false);
    });

    it('should track again when the marker look changes', async () => {
        const { result, rerender } = await renderTracking({ visualKey: 'a', isAnimating: false });
        await act(async () => {
            jest.advanceTimersByTime(MARKER_SETTLE_MS);
        });

        await rerender({ visualKey: 'b', isAnimating: false });
        expect(result.current).toBe(true);

        await act(async () => {
            jest.advanceTimersByTime(MARKER_SETTLE_MS);
        });
        expect(result.current).toBe(false);
    });

    it('should keep tracking for as long as the marker animates', async () => {
        const { result } = await renderTracking({ visualKey: 'a', isAnimating: true });

        await act(async () => {
            jest.advanceTimersByTime(MARKER_SETTLE_MS * 10);
        });

        expect(result.current).toBe(true);
    });

    it('should settle after an animation stops', async () => {
        const { result, rerender } = await renderTracking({ visualKey: 'a', isAnimating: true });

        await rerender({ visualKey: 'a', isAnimating: false });
        await act(async () => {
            jest.advanceTimersByTime(MARKER_SETTLE_MS);
        });

        expect(result.current).toBe(false);
    });
});
