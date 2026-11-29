import React, { useState, useEffect, useEffectEvent, useRef } from 'react';
import {
    StyleSheet,
    View,
    TextInput,
    ScrollView,
    TouchableOpacity,
    Text,
    Platform,
    Keyboard,
} from 'react-native';
import type { TextInputInstance } from 'react-native';
import { getPlacePredictions } from '../services/autocomplete';
import { COLORS, MAX_RESULTS, SPACING, FONT_SIZES, BORDER_RADIUS } from '../constants';
import { logger, generateSessionToken } from '../utils';
import { useDebounce } from '../hooks/useDebounce';
import { PlacePrediction } from '../types/api';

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
    /** `inline`: no fill or padding, for a field inside a row that already has its own background. */
    variant?: 'default' | 'inline';
}

const DEBOUNCE_MS = 300;
const MIN_QUERY_LENGTH = 3;
/** Lets a tap on a prediction land before the dropdown closes on blur. */
const BLUR_CLOSE_DELAY_MS = 100;
/** Height of the inline field: one 16pt line with room for descenders. */
const INLINE_INPUT_HEIGHT = 24;

/** Text the user typed. A new object per keystroke, so retyping the same text still searches. */
interface Query {
    text: string;
}

export const LocationInput: React.FC<LocationInputProps> = ({
    value,
    onChangeText,
    onPlaceSelected,
    placeholder,
    onInputFocus,
    userLocation,
    accessibilityLabel,
    variant = 'default',
}) => {
    const [predictions, setPredictions] = useState<PlacePrediction[]>([]);
    const [isDropdownOpen, setIsDropdownOpen] = useState(false);
    // Only typed text is searched. Values set by the parent (a selection, a prefill, or another
    // participant's address after a row is reused) never fetch or open the dropdown.
    const [query, setQuery] = useState<Query | null>(null);
    const debouncedQuery = useDebounce(query, DEBOUNCE_MS);
    const inputRef = useRef<TextInputInstance>(null);
    const sessionTokenRef = useRef(generateSessionToken());
    // Bumped whenever earlier requests become stale (new request, selection, clear, blur, unmount).
    const requestIdRef = useRef(0);
    const blurTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    const closeDropdown = () => {
        requestIdRef.current += 1;
        setQuery(null);
        setIsDropdownOpen(false);
        setPredictions([]);
    };

    // Reads the latest userLocation without making it a reason to refetch.
    const fetchPredictions = useEffectEvent(async (text: string) => {
        requestIdRef.current += 1;
        const requestId = requestIdRef.current;
        try {
            const results = await getPlacePredictions(text, {
                sessionToken: sessionTokenRef.current,
                bias: userLocation ?? null,
            });
            if (requestId !== requestIdRef.current) return;
            setPredictions(results.slice(0, MAX_RESULTS.PREDICTIONS));
            setIsDropdownOpen(results.length > 0);
        } catch (error) {
            if (requestId !== requestIdRef.current) return;
            logger.error('Failed to fetch place predictions:', error);
            setPredictions([]);
            setIsDropdownOpen(false);
        }
    });

    useEffect(() => {
        if (debouncedQuery) {
            fetchPredictions(debouncedQuery.text);
        }
    }, [debouncedQuery]);

    useEffect(() => () => {
        requestIdRef.current += 1;
        if (blurTimerRef.current) clearTimeout(blurTimerRef.current);
    }, []);

    const handleChangeText = (text: string) => {
        onChangeText(text);
        if (text.trim().length < MIN_QUERY_LENGTH) {
            closeDropdown();
        } else {
            setQuery({ text });
        }
    };

    const handleSelectPrediction = (prediction: PlacePrediction) => {
        closeDropdown();
        onChangeText(prediction.description);
        onPlaceSelected?.(prediction.place_id, prediction.description, sessionTokenRef.current);
        sessionTokenRef.current = generateSessionToken();
        Keyboard.dismiss();
    };

    const handleFocus = () => {
        if (blurTimerRef.current) clearTimeout(blurTimerRef.current);
        onInputFocus?.();
    };

    const handleBlur = () => {
        if (blurTimerRef.current) clearTimeout(blurTimerRef.current);
        blurTimerRef.current = setTimeout(closeDropdown, BLUR_CLOSE_DELAY_MS);
    };

    return (
        <View style={styles.container}>
            <View style={styles.inputWrapper}>
                <TextInput
                    ref={inputRef}
                    style={variant === 'inline' ? [styles.input, styles.inputInline] : styles.input}
                    accessibilityLabel={accessibilityLabel}
                    value={value || ''}
                    onChangeText={handleChangeText}
                    placeholder={placeholder}
                    placeholderTextColor={COLORS.TEXT_SECONDARY}
                    onFocus={handleFocus}
                    onBlur={handleBlur}
                />
            </View>

            {isDropdownOpen && predictions.length > 0 && (
                <View style={[styles.predictionsContainer, variant === 'inline' && styles.predictionsInline]}>
                    <ScrollView
                        keyboardShouldPersistTaps="always"
                        style={styles.scrollView}
                        nestedScrollEnabled={true}
                    >
                        {predictions.map((prediction) => (
                            <TouchableOpacity
                                key={prediction.place_id}
                                style={styles.predictionItem}
                                onPress={() => handleSelectPrediction(prediction)}
                                activeOpacity={0.7}
                                accessibilityRole="button"
                            >
                                <Text style={styles.predictionText}>
                                    {prediction.description}
                                </Text>
                            </TouchableOpacity>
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
        zIndex: 999,
        elevation: Platform.OS === 'android' ? 999 : 0,
        position: 'relative',
    },
    inputWrapper: {
        width: '100%',
        zIndex: 999,
        elevation: Platform.OS === 'android' ? 999 : 0,
    },
    input: {
        height: 50,
        backgroundColor: COLORS.BACKGROUND,
        borderRadius: BORDER_RADIUS.LARGE,
        paddingHorizontal: SPACING.MEDIUM,
        fontSize: 15,
        color: COLORS.TEXT,
    },
    inputInline: {
        height: INLINE_INPUT_HEIGHT,
        backgroundColor: 'transparent',
        borderRadius: 0,
        paddingHorizontal: 0,
        paddingVertical: 0,
        fontSize: FONT_SIZES.LARGE,
        fontWeight: '500',
    },
    predictionsInline: {
        top: INLINE_INPUT_HEIGHT + SPACING.XS,
    },
    predictionsContainer: {
        position: 'absolute',
        top: 54,
        left: 0,
        right: 0,
        backgroundColor: COLORS.SURFACE,
        borderRadius: BORDER_RADIUS.XL,
        maxHeight: 200,
        shadowColor: COLORS.TEXT,
        shadowOffset: {
            width: 0,
            height: 4,
        },
        shadowOpacity: 0.12,
        shadowRadius: 12,
        elevation: Platform.OS === 'android' ? 999 : 0,
        zIndex: 999,
        overflow: 'hidden',
    },
    scrollView: {
        maxHeight: 200,
    },
    predictionItem: {
        padding: 15,
        borderBottomWidth: 1,
        borderBottomColor: COLORS.BORDER_LIGHT,
    },
    predictionText: {
        fontSize: FONT_SIZES.MEDIUM,
        color: COLORS.TEXT,
    },
});
