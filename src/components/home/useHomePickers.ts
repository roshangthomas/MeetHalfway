import { useCallback, useRef, useState, type RefObject } from 'react';
import { Keyboard } from 'react-native';
import type { BottomSheetModal } from '@gorhom/bottom-sheet';
import { useDismissOnBack } from '../../hooks';
import { hapticSelection } from '../../utils';

type PickerKey = 'travelMode' | 'categories';

export interface HomePickers {
    travelSheetRef: RefObject<BottomSheetModal | null>;
    categorySheetRef: RefObject<BottomSheetModal | null>;
    openTravelMode: () => void;
    openCategories: () => void;
    dismissTravelMode: () => void;
    /** Pass to each picker's `onDismiss`. */
    handlePickerDismiss: () => void;
}

/**
 * Presents Home's travel-mode and category picker sheets. While one is open the
 * Android back button closes it rather than leaving the app (Home is the root).
 */
export function useHomePickers(): HomePickers {
    const travelSheetRef = useRef<BottomSheetModal>(null);
    const categorySheetRef = useRef<BottomSheetModal>(null);
    const [openPicker, setOpenPicker] = useState<PickerKey | null>(null);

    const sheetFor = useCallback(
        (key: PickerKey) => (key === 'travelMode' ? travelSheetRef : categorySheetRef),
        [],
    );

    const open = useCallback(
        (key: PickerKey) => {
            Keyboard.dismiss();
            hapticSelection();
            setOpenPicker(key);
            sheetFor(key).current?.present();
        },
        [sheetFor],
    );
    const openTravelMode = useCallback(() => open('travelMode'), [open]);
    const openCategories = useCallback(() => open('categories'), [open]);
    const dismissTravelMode = useCallback(() => travelSheetRef.current?.dismiss(), []);

    const dismissOpenPicker = useCallback(() => {
        if (openPicker) sheetFor(openPicker).current?.dismiss();
    }, [openPicker, sheetFor]);
    const handlePickerDismiss = useCallback(() => setOpenPicker(null), []);

    useDismissOnBack(openPicker !== null, dismissOpenPicker);

    return { travelSheetRef, categorySheetRef, openTravelMode, openCategories, dismissTravelMode, handlePickerDismiss };
}
