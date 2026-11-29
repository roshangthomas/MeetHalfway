import { useEffect, useState } from 'react';
import { MARKER_SETTLE_MS } from './mapMarkerStyles';

/**
 * Value for a custom Marker's `tracksViewChanges`. On while the marker animates;
 * otherwise on for `MARKER_SETTLE_MS` after mount and after every change of
 * `visualKey` or `isAnimating` (so Android redraws the new look), then off. Any
 * change restarts the window, even back to a look that had settled before.
 * iOS Apple Maps ignores the prop.
 *
 * @param visualKey changes whenever anything drawn inside the marker changes
 */
export function useMarkerViewTracking(visualKey: string, isAnimating: boolean): boolean {
    const [trackedLook, setTrackedLook] = useState({ visualKey, isAnimating });
    const [isSettled, setIsSettled] = useState(false);

    // Restart tracking in the same render the look changes (adjusting state from props).
    if (trackedLook.visualKey !== visualKey || trackedLook.isAnimating !== isAnimating) {
        setTrackedLook({ visualKey, isAnimating });
        setIsSettled(false);
    }

    useEffect(() => {
        if (isAnimating) {
            return undefined;
        }
        const timer = setTimeout(() => setIsSettled(true), MARKER_SETTLE_MS);
        return () => clearTimeout(timer);
    }, [visualKey, isAnimating]);

    return isAnimating || !isSettled;
}
