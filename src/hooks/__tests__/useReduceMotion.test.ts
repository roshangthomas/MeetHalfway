import { AccessibilityInfo } from 'react-native';
import { act, renderHook } from '@testing-library/react-native';
import { useReduceMotion } from '../useReduceMotion';

type ReduceMotionListener = (isEnabled: boolean) => void;

const mockReduceMotion = (isEnabled: boolean) => {
    jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(isEnabled);
};

/** Captures the listener the hook registers for `reduceMotionChanged`. */
const captureListener = () => {
    const remove = jest.fn();
    const captured: { listener: ReduceMotionListener | null } = { listener: null };
    jest.spyOn(AccessibilityInfo, 'addEventListener').mockImplementation((eventName, handler) => {
        if (eventName === 'reduceMotionChanged') {
            captured.listener = handler;
        }
        return { remove };
    });
    return { captured, remove };
};

describe('useReduceMotion', () => {
    afterEach(() => {
        jest.restoreAllMocks();
    });

    it('should report false when the system setting is off', async () => {
        mockReduceMotion(false);

        const { result } = await renderHook(() => useReduceMotion());

        expect(result.current).toBe(false);
    });

    it('should report true once the system setting resolves as on', async () => {
        mockReduceMotion(true);

        const { result } = await renderHook(() => useReduceMotion());

        expect(result.current).toBe(true);
    });

    it('should follow changes to the setting while mounted', async () => {
        mockReduceMotion(false);
        const { captured } = captureListener();
        const { result } = await renderHook(() => useReduceMotion());

        await act(async () => captured.listener?.(true));

        expect(result.current).toBe(true);
    });

    it('should remove its listener when unmounted', async () => {
        mockReduceMotion(false);
        const { remove } = captureListener();
        const { unmount } = await renderHook(() => useReduceMotion());

        await unmount();

        expect(remove).toHaveBeenCalledTimes(1);
    });
});
