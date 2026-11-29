import React from 'react';
import type { Ref } from 'react';
import type { BottomSheetModal } from '@gorhom/bottom-sheet';
import { HOME_COPY, TRAVEL_MODE_CONFIG, TRAVEL_MODES } from '../../constants';
import type { TravelMode } from '../../types';
import { PickerOption, PickerSheet } from './PickerSheet';

interface TravelModeSheetProps {
    selectedMode: TravelMode;
    onSelect: (mode: TravelMode) => void;
    onDismiss?: () => void;
    ref?: Ref<BottomSheetModal>;
}

/** Single-choice picker for Drive / Walk / Bike / Transit. */
export const TravelModeSheet = React.memo(function TravelModeSheet({
    selectedMode,
    onSelect,
    onDismiss,
    ref,
}: TravelModeSheetProps) {
    return (
        <PickerSheet ref={ref} title={HOME_COPY.TRAVEL_MODE_TITLE} onDismiss={onDismiss}>
            {TRAVEL_MODES.map((mode) => (
                <PickerOption
                    key={mode}
                    value={mode}
                    label={TRAVEL_MODE_CONFIG[mode].label}
                    icon={TRAVEL_MODE_CONFIG[mode].icon}
                    isSelected={mode === selectedMode}
                    role="radio"
                    onPress={onSelect}
                />
            ))}
        </PickerSheet>
    );
});
