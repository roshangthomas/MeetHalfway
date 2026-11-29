import { useEffect } from 'react';
import { BackHandler } from 'react-native';

/**
 * While `isOpen`, the Android back button calls `dismiss` and is consumed, so it
 * closes an overlay (e.g. a bottom-sheet picker) instead of leaving the screen.
 */
export function useDismissOnBack(isOpen: boolean, dismiss: () => void): void {
    useEffect(() => {
        if (!isOpen) {
            return undefined;
        }
        const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
            dismiss();
            return true;
        });
        return () => subscription.remove();
    }, [isOpen, dismiss]);
}
