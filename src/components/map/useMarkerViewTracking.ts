import { useEffect, useState } from 'react';
import { MARKER_SETTLE_MS } from './mapMarkerStyles';

/**
 * Value for a custom Marker's `tracksViewChanges`. On while the marker animates;
 * otherwise on for `MARKER_SETTLE_MS` after mount or after `visualKey` changes (so
 * Android redraws the new look), then off. iOS Apple Maps ignores the prop.
 *
 * @param visualKey changes whenever anything drawn inside the marker changes
 */
export function useMarkerViewTracking(visualKey: string, isAnimating: boolean): boolean {
    const [settledKey, setSettledKey] = useState<string | null>(null);

    useEffect(() => {
        if (isAnimating) {
            return undefined;
        }
        const timer = setTimeout(() => setSettledKey(visualKey), MARKER_SETTLE_MS);
        return () => clearTimeout(timer);
    }, [visualKey, isAnimating]);

    return isAnimating || settledKey !== visualKey;
}
