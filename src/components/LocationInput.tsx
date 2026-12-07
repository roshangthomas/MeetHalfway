import React, { useCallback, useEffect, useRef } from 'react';
import { Keyboard, Platform, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { BORDER_RADIUS, COLORS, SHADOWS, SPACING, TYPE_SCALE } from '../constants';
import { usePlaceAutocomplete } from '../hooks/usePlaceAutocomplete';
import type { PlacePrediction } from '../types/api';
import { PredictionRow } from './location/PredictionRow';

interface LocationInputProps {
    value: string | null;
    onChangeText: (text: string) => void;
    /** `sessionToken` must be sent with the place lookup that resolves `placeId`. */
    onPlaceSelected?: (placeId: string, description: string, sessionToken: string) => void;
    placeholder: string;
    onInputFocus?: () => void;
    userLocation?: { latitude: number; longitude: number } | null;
    /** Screen-reader label for the field (the placeholder is not a label). */
    accessibilityLabel?: string;
}

/** Lets a tap on a prediction land before the dropdown closes on blur. */
const BLUR_CLOSE_DELAY_MS = 100;
const INPUT_HEIGHT = 50;
const DROPDOWN_OFFSET = INPUT_HEIGHT + SPACING.XS;
/** About four and a half rows, so a cut-off row shows the list scrolls. */
const DROPDOWN_MAX_HEIGHT = 280;
/** Keeps the dropdown above the content after the field (Android stacks by elevation). */
const DROPDOWN_LAYER = 999;

/** Address field with a floating suggestion list, for the location screens' forms. */
export const LocationInput: React.FC<LocationInputProps> = ({
    value,
    onChangeText,
    onPlaceSelected,
    placeholder,
    onInputFocus,
    userLocation,
    accessibilityLabel,
}) => {
    const { predictions, search, clear, completeSession } = usePlaceAutocomplete(userLocation);
    const blurTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    useEffect(
        () => () => {
            if (blurTimerRef.current) clearTimeout(blurTimerRef.current);
        },
        [],
    );

    // Only typed text is searched. Values set by the parent (a selection or a prefill)
    // never fetch or open the dropdown.
    const handleChangeText = (text: string) => {
        onChangeText(text);
        search(text);
    };

    const handleSelectPrediction = useCallback(
        (prediction: PlacePrediction) => {
            clear();
            onChangeText(prediction.description);
            onPlaceSelected?.(prediction.place_id, prediction.description, completeSession());
            Keyboard.dismiss();
        },
        [clear, onChangeText, onPlaceSelected, completeSession],
    );

    const handleFocus = () => {
        if (blurTimerRef.current) clearTimeout(blurTimerRef.current);
        onInputFocus?.();
    };

    const handleBlur = () => {
        if (blurTimerRef.current) clearTimeout(blurTimerRef.current);
        blurTimerRef.current = setTimeout(clear, BLUR_CLOSE_DELAY_MS);
    };

    return (
        <View style={styles.container}>
            <TextInput
                style={styles.input}
                accessibilityLabel={accessibilityLabel}
                value={value || ''}
                onChangeText={handleChangeText}
                placeholder={placeholder}
                placeholderTextColor={COLORS.TEXT_SECONDARY_ON_TINT}
                autoCorrect={false}
                onFocus={handleFocus}
                onBlur={handleBlur}
            />

            {predictions.length > 0 && (
                <View style={styles.dropdown}>
                    <ScrollView keyboardShouldPersistTaps="always" nestedScrollEnabled style={styles.dropdownScroll}>
                        {predictions.map((prediction, index) => (
                            <PredictionRow
                                key={prediction.place_id}
                                prediction={prediction}
                                onSelect={handleSelectPrediction}
                                hasDivider={index < predictions.length - 1}
                            />
                        ))}
                    </ScrollView>
                </View>
            )}
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        width: '100%',
        zIndex: DROPDOWN_LAYER,
        elevation: Platform.OS === 'android' ? DROPDOWN_LAYER : 0,
    },
    input: {
        height: INPUT_HEIGHT,
        backgroundColor: COLORS.BACKGROUND,
        borderRadius: BORDER_RADIUS.LARGE,
        paddingHorizontal: SPACING.MEDIUM,
        fontSize: TYPE_SCALE.BODY,
        color: COLORS.TEXT,
    },
    dropdown: {
        position: 'absolute',
        top: DROPDOWN_OFFSET,
        left: 0,
        right: 0,
        maxHeight: DROPDOWN_MAX_HEIGHT,
        // Padding instead of overflow: hidden, which would clip the iOS shadow; it keeps
        // a pressed row's square corners inside the rounded card.
        paddingHorizontal: SPACING.SMALL,
        paddingVertical: SPACING.XS,
        backgroundColor: COLORS.SURFACE,
        borderRadius: BORDER_RADIUS.XL,
        ...SHADOWS.MEDIUM,
        zIndex: DROPDOWN_LAYER,
        elevation: Platform.OS === 'android' ? DROPDOWN_LAYER : 0,
    },
    dropdownScroll: {
        maxHeight: DROPDOWN_MAX_HEIGHT - 2 * SPACING.XS,
    },
});
