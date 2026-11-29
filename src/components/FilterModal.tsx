import React, { useCallback, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FontAwesome } from '@expo/vector-icons';
import Slider from '@react-native-community/slider';
import { ACCESSIBILITY_LABELS, COLORS, ERROR_MESSAGES, FILTER_COPY, SPACING } from '../constants';
import { hapticLight } from '../utils';
import { styles } from './FilterModal.styles';

export interface FilterOptions {
    minRating: number;
    minReviews: number;
    maxPrice: number; // 1-4
}

const RATING_RANGE = { min: 0, max: 5 } as const;
const PRICE_RANGE = { min: 1, max: 4 } as const;
const DEFAULT_FILTERS: FilterOptions = { minRating: RATING_RANGE.min, minReviews: 0, maxPrice: PRICE_RANGE.max };
/** Draft review count while the typed text is negative; Apply stays disabled until it is fixed. */
const INVALID_REVIEW_COUNT = -1;
const STAR_ICON_SIZE = 20;
const CLOSE_ICON_SIZE = 24;

/** 1…n, one symbol per step of the scale. */
const scaleSteps = (count: number) => Array.from({ length: count }, (_, index) => index + 1);
/** "0"…"max": the slider's native accessibility speaks the entry at the current value plus its units. */
const sliderIncrements = (max: number) => Array.from({ length: max + 1 }, (_, value) => String(value));

const RATING_STEPS = scaleSteps(RATING_RANGE.max);
const PRICE_STEPS = scaleSteps(PRICE_RANGE.max);
const RATING_INCREMENTS = sliderIncrements(RATING_RANGE.max);
const PRICE_INCREMENTS = sliderIncrements(PRICE_RANGE.max);

/** Empty text means "no minimum"; non-numbers are ignored; negatives are kept as invalid. */
const parseReviewCount = (text: string): number | null => {
    if (text === '') {
        return 0;
    }
    const value = parseInt(text, 10);
    if (Number.isNaN(value)) {
        return null;
    }
    return value < 0 ? INVALID_REVIEW_COUNT : value;
};

interface FilterSliderProps {
    label: string;
    min: number;
    max: number;
    value: number;
    valueText: string;
    units: string;
    increments: string[];
    onChange: (value: number) => void;
}

/**
 * Every value change updates the draft, so screen-reader adjustments (which send no
 * sliding start/complete events) count as much as a drag.
 */
const FilterSlider = React.memo<FilterSliderProps>(({ label, min, max, value, valueText, units, increments, onChange }) => (
    <Slider
        style={styles.slider}
        minimumValue={min}
        maximumValue={max}
        step={1}
        value={value}
        onValueChange={onChange}
        onSlidingComplete={onChange}
        accessibilityLabel={label}
        accessibilityValue={{ min, max, now: value, text: valueText }}
        accessibilityUnits={units}
        accessibilityIncrements={increments}
        minimumTrackTintColor={COLORS.PRIMARY}
        maximumTrackTintColor={COLORS.GRAY_LIGHT}
        thumbTintColor={COLORS.PRIMARY}
    />
));

FilterSlider.displayName = 'FilterSlider';

interface FilterSectionProps {
    title: string;
    children: React.ReactNode;
}

const FilterSection: React.FC<FilterSectionProps> = ({ title, children }) => (
    <View style={styles.section}>
        <Text style={styles.sectionTitle}>{title}</Text>
        {children}
    </View>
);

interface FilterModalProps {
    visible: boolean;
    onClose: () => void;
    onApply: (filters: FilterOptions) => void;
    initialFilters: FilterOptions;
}

export const FilterModal = React.memo<FilterModalProps>(({ visible, onClose, onApply, initialFilters }) => {
    const insets = useSafeAreaInsets();
    const [draft, setDraft] = useState<FilterOptions>(initialFilters);
    const [wasVisible, setWasVisible] = useState(visible);

    // Drafts are discarded on close: each time the modal opens it starts from the applied filters.
    if (visible !== wasVisible) {
        setWasVisible(visible);
        if (visible) {
            setDraft(initialFilters);
        }
    }

    const isReviewCountInvalid = draft.minReviews < 0;

    const setMinRating = useCallback((minRating: number) => setDraft((prev) => ({ ...prev, minRating })), []);
    const setMaxPrice = useCallback((maxPrice: number) => setDraft((prev) => ({ ...prev, maxPrice })), []);
    const setReviewText = useCallback((text: string) => {
        const minReviews = parseReviewCount(text);
        if (minReviews !== null) {
            setDraft((prev) => ({ ...prev, minReviews }));
        }
    }, []);

    const handleReset = () => {
        hapticLight();
        setDraft(DEFAULT_FILTERS);
    };

    const handleApply = () => {
        hapticLight();
        onApply(draft);
    };

    const ratingText = FILTER_COPY.starsOrMore(draft.minRating);

    return (
        <Modal
            animationType="slide"
            transparent
            statusBarTranslucent
            navigationBarTranslucent
            visible={visible}
            onRequestClose={onClose}
        >
            <View style={styles.backdrop}>
                {/* Tapping outside the sheet closes it; screen readers use the close button or escape gesture. */}
                <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessible={false} importantForAccessibility="no" />
                <View
                    testID="filter-sheet"
                    style={[styles.sheet, { paddingBottom: Math.max(SPACING.LARGE, insets.bottom) }]}
                    onAccessibilityEscape={onClose}
                >
                    <View style={styles.header}>
                        <Text style={styles.title} accessibilityRole="header">{FILTER_COPY.TITLE}</Text>
                        <TouchableOpacity
                            style={styles.closeButton}
                            onPress={onClose}
                            accessibilityRole="button"
                            accessibilityLabel={ACCESSIBILITY_LABELS.CLOSE_FILTERS}
                        >
                            <FontAwesome name="times" size={CLOSE_ICON_SIZE} color={COLORS.TEXT} />
                        </TouchableOpacity>
                    </View>

                    <ScrollView style={styles.scrollView}>
                        <FilterSection title={FILTER_COPY.MIN_RATING}>
                            <View style={styles.sliderContainer}>
                                <View style={styles.stars} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
                                    {RATING_STEPS.map((star) => (
                                        <FontAwesome
                                            key={star}
                                            name={star <= draft.minRating ? 'star' : 'star-o'}
                                            size={STAR_ICON_SIZE}
                                            color={star <= draft.minRating ? COLORS.WARNING : COLORS.GRAY_LIGHT}
                                        />
                                    ))}
                                </View>
                                <FilterSlider
                                    label={ACCESSIBILITY_LABELS.MIN_RATING_SLIDER}
                                    min={RATING_RANGE.min}
                                    max={RATING_RANGE.max}
                                    value={draft.minRating}
                                    valueText={ratingText}
                                    units={FILTER_COPY.RATING_UNITS}
                                    increments={RATING_INCREMENTS}
                                    onChange={setMinRating}
                                />
                                <Text style={styles.secondaryText}>{ratingText}</Text>
                            </View>
                        </FilterSection>

                        <FilterSection title={FILTER_COPY.MIN_REVIEWS}>
                            <View style={styles.inputRow}>
                                <TextInput
                                    style={[styles.textInput, isReviewCountInvalid && styles.textInputError]}
                                    keyboardType="number-pad"
                                    value={draft.minReviews === 0 ? '' : String(draft.minReviews)}
                                    onChangeText={setReviewText}
                                    placeholder={FILTER_COPY.REVIEWS_PLACEHOLDER}
                                    placeholderTextColor={COLORS.TEXT_SECONDARY_ON_TINT}
                                    accessibilityLabel={ACCESSIBILITY_LABELS.MIN_REVIEWS_INPUT}
                                />
                                <Text style={styles.secondaryText}>{FILTER_COPY.REVIEWS_OR_MORE}</Text>
                            </View>
                            {isReviewCountInvalid && (
                                <Text style={styles.errorText} accessibilityRole="alert" accessibilityLiveRegion="polite">
                                    {ERROR_MESSAGES.MIN_REVIEWS_INVALID}
                                </Text>
                            )}
                        </FilterSection>

                        <FilterSection title={FILTER_COPY.MAX_PRICE}>
                            <View style={styles.sliderContainer}>
                                <View style={styles.prices} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
                                    {PRICE_STEPS.map((price) => (
                                        <Text
                                            key={price}
                                            style={[styles.priceSymbol, price <= draft.maxPrice ? styles.priceActive : styles.priceInactive]}
                                        >
                                            {FILTER_COPY.PRICE_SYMBOL}
                                        </Text>
                                    ))}
                                </View>
                                <FilterSlider
                                    label={ACCESSIBILITY_LABELS.MAX_PRICE_SLIDER}
                                    min={PRICE_RANGE.min}
                                    max={PRICE_RANGE.max}
                                    value={draft.maxPrice}
                                    valueText={FILTER_COPY.priceLevelOf(draft.maxPrice, PRICE_RANGE.max)}
                                    units={FILTER_COPY.PRICE_UNITS}
                                    increments={PRICE_INCREMENTS}
                                    onChange={setMaxPrice}
                                />
                            </View>
                        </FilterSection>
                    </ScrollView>

                    <View style={styles.buttonRow}>
                        <TouchableOpacity style={styles.resetButton} onPress={handleReset} accessibilityRole="button">
                            <Text style={styles.resetButtonText}>{FILTER_COPY.RESET}</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                            style={[styles.applyButton, isReviewCountInvalid && styles.applyButtonDisabled]}
                            onPress={handleApply}
                            disabled={isReviewCountInvalid}
                            accessibilityRole="button"
                            accessibilityState={{ disabled: isReviewCountInvalid }}
                        >
                            <Text style={styles.applyButtonText}>{FILTER_COPY.APPLY}</Text>
                        </TouchableOpacity>
                    </View>
                </View>
            </View>
        </Modal>
    );
});

FilterModal.displayName = 'FilterModal';
