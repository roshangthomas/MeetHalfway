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

    it('should track for the full settle window when a pulse stops on a look that had settled before', async () => {
        const { result, rerender } = await renderTracking({ visualKey: 'a', isAnimating: false });
        await act(async () => {
            jest.advanceTimersByTime(MARKER_SETTLE_MS);
        });
        await rerender({ visualKey: 'a', isAnimating: true });

        await rerender({ visualKey: 'a', isAnimating: false });
        expect(result.current).toBe(true);

        await act(async () => {
            jest.advanceTimersByTime(MARKER_SETTLE_MS - 1);
        });
        expect(result.current).toBe(true);

        await act(async () => {
            jest.advanceTimersByTime(1);
        });
        expect(result.current).toBe(false);
    });

    it('should track for the full settle window when the look changes and quickly changes back', async () => {
        const { result, rerender } = await renderTracking({ visualKey: 'a', isAnimating: false });
        await act(async () => {
            jest.advanceTimersByTime(MARKER_SETTLE_MS);
        });
        await rerender({ visualKey: 'b', isAnimating: false });
        await act(async () => {
            jest.advanceTimersByTime(MARKER_SETTLE_MS / 2);
        });

        await rerender({ visualKey: 'a', isAnimating: false });
        expect(result.current).toBe(true);

        await act(async () => {
            jest.advanceTimersByTime(MARKER_SETTLE_MS - 1);
        });
        expect(result.current).toBe(true);

        await act(async () => {
            jest.advanceTimersByTime(1);
        });
        expect(result.current).toBe(false);
    });
});
