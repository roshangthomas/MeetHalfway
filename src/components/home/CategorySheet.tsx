import React, { useCallback } from 'react';
import type { Ref } from 'react';
import type { BottomSheetModal } from '@gorhom/bottom-sheet';
import { HOME_COPY } from '../../constants';
import { MIN_CATEGORIES, PLACE_CATEGORY_LABELS, type PlaceCategory } from '../../types';
import { hapticSelection } from '../../utils';
import { PickerOption, PickerSheet } from './PickerSheet';

const CATEGORY_ORDER = Object.keys(PLACE_CATEGORY_LABELS).filter(
    (key): key is PlaceCategory => key in PLACE_CATEGORY_LABELS,
);

interface CategorySheetProps {
    selected: readonly PlaceCategory[];
    onChange: (categories: PlaceCategory[]) => void;
    onDismiss?: () => void;
    ref?: Ref<BottomSheetModal>;
}

/** Multi-choice picker for place types; the last selected type cannot be turned off. */
export const CategorySheet = React.memo(function CategorySheet({ selected, onChange, onDismiss, ref }: CategorySheetProps) {
    const isAtMinimum = selected.length <= MIN_CATEGORIES;

    const handleToggle = useCallback(
        (category: PlaceCategory) => {
            hapticSelection();
            if (!selected.includes(category)) {
                onChange([...selected, category]);
            } else if (selected.length > MIN_CATEGORIES) {
                onChange(selected.filter((item) => item !== category));
            }
        },
        [selected, onChange],
    );

    return (
        <PickerSheet ref={ref} title={HOME_COPY.CATEGORIES_TITLE} onDismiss={onDismiss}>
            {CATEGORY_ORDER.map((category) => {
                const isSelected = selected.includes(category);
                return (
                    <PickerOption
                        key={category}
                        value={category}
                        label={PLACE_CATEGORY_LABELS[category]}
                        isSelected={isSelected}
                        role="checkbox"
                        onPress={handleToggle}
                        accessibilityHint={isSelected && isAtMinimum ? HOME_COPY.LAST_CATEGORY_HINT : undefined}
                    />
                );
            })}
        </PickerSheet>
    );
});
