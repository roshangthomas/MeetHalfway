import React, { useCallback, useMemo, useRef } from 'react';
import {
    ActivityIndicator,
    FlatList,
    Keyboard,
    Pressable,
    StyleSheet,
    Text,
    TextInput,
    View,
    type ListRenderItem,
    type TextInputInstance,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import {
    ADDRESS_SEARCH_COPY,
    BORDER_RADIUS,
    COLORS,
    ERROR_MESSAGES,
    HOME_COPY,
    MAX_RESULTS,
    MIN_TOUCH_TARGET,
    SPACING,
    TYPE_SCALE,
} from '../../constants';
import { usePlaceAutocomplete, type AutocompleteStatus } from '../../hooks';
import type { Location } from '../../types';
import type { PlacePrediction } from '../../types/api';
import { hapticSelection, toUserMessage } from '../../utils';
import { PredictionRow } from '../location';
import { ParticipantDot } from './RouteBlock';

const FIELD_HEIGHT = 48;
const FIELD_BORDER_WIDTH = 1.5;
const SEARCH_ICON_SIZE = 18;
const CLEAR_ICON_SIZE = 18;
const HEADER_GAP = 12;
const STATUS_LINE_HEIGHT = 20;

interface AddressSearchPanelProps {
    /** "Them", "Person 3". */
    name: string;
    /** Position among everyone (the user is 0), for the dot colour. */
    position: number;
    value: string;
    userLocation: Location | null;
    /** Every keystroke: what is typed is the address until a suggestion is picked. */
    onChangeText: (text: string) => void;
    /** `sessionToken` must be sent with the place lookup that resolves `placeId`. */
    onSelectPlace: (placeId: string, description: string, sessionToken: string) => void;
    /** Keeps the typed text and goes back to the sheet. */
    onDone: () => void;
}

interface SearchStatusProps {
    status: AutocompleteStatus;
    searchedText: string | null;
    error: unknown;
}

/** What shows instead of suggestions: a hint, "Searching…", no matches, or the error. */
const SearchStatus = ({ status, searchedText, error }: SearchStatusProps) => {
    if (status === 'loading') {
        return (
            <View style={[styles.status, styles.statusRow]} accessibilityLiveRegion="polite">
                <ActivityIndicator size="small" color={COLORS.PRIMARY_TEXT} />
                <Text style={styles.statusText}>{ADDRESS_SEARCH_COPY.SEARCHING}</Text>
            </View>
        );
    }
    if (status === 'done' && searchedText) {
        return (
            <View style={styles.status} accessibilityLiveRegion="polite">
                <Text style={styles.statusTitle}>{ADDRESS_SEARCH_COPY.noMatches(searchedText)}</Text>
                <Text style={styles.statusText}>{ADDRESS_SEARCH_COPY.NO_MATCHES_HINT}</Text>
            </View>
        );
    }
    if (status === 'error') {
        return (
            <View style={styles.status} accessibilityLiveRegion="polite">
                <Text style={styles.statusText}>{toUserMessage(error, ERROR_MESSAGES.UNKNOWN_ERROR)}</Text>
            </View>
        );
    }
    return (
        <View style={styles.status}>
            <Text style={styles.statusText}>{ADDRESS_SEARCH_COPY.HINT}</Text>
        </View>
    );
};

const keyExtractor = (prediction: PlacePrediction) => prediction.place_id;

/**
 * Home's address search for one person: fills the sheet while they type, so the
 * suggestions get the whole width and the room above the keyboard.
 */
export const AddressSearchPanel = React.memo(function AddressSearchPanel({
    name,
    position,
    value,
    userLocation,
    onChangeText,
    onSelectPlace,
    onDone,
}: AddressSearchPanelProps) {
    const insets = useSafeAreaInsets();
    const inputRef = useRef<TextInputInstance>(null);
    const { predictions, status, searchedText, error, search, clear, completeSession } = usePlaceAutocomplete(userLocation);

    const handleChangeText = useCallback(
        (text: string) => {
            onChangeText(text);
            search(text);
        },
        [onChangeText, search],
    );

    const handleClear = useCallback(() => {
        onChangeText('');
        clear();
        inputRef.current?.focus();
    }, [onChangeText, clear]);

    const handleSelect = useCallback(
        (prediction: PlacePrediction) => {
            clear();
            hapticSelection();
            Keyboard.dismiss();
            onSelectPlace(prediction.place_id, prediction.description, completeSession());
        },
        [clear, completeSession, onSelectPlace],
    );

    const lastIndex = predictions.length - 1;
    const renderItem = useCallback<ListRenderItem<PlacePrediction>>(
        ({ item, index }) => <PredictionRow prediction={item} onSelect={handleSelect} hasDivider={index < lastIndex} />,
        [handleSelect, lastIndex],
    );

    const listContentStyle = useMemo(
        () => [styles.listContent, { paddingBottom: insets.bottom + SPACING.MEDIUM }],
        [insets.bottom],
    );

    return (
        <View style={styles.panel}>
            <View style={styles.header}>
                <ParticipantDot index={position} />
                <Text style={styles.title} accessibilityRole="header" numberOfLines={1}>
                    {name}
                </Text>
                <Pressable
                    style={({ pressed }) => [styles.done, pressed && styles.pressed]}
                    onPress={onDone}
                    accessibilityRole="button"
                    accessibilityLabel={HOME_COPY.DONE}
                    accessibilityHint={HOME_COPY.DONE_HINT}
                >
                    <Text style={styles.doneText}>{HOME_COPY.DONE}</Text>
                </Pressable>
            </View>
            <View style={styles.field}>
                <Ionicons name="search" size={SEARCH_ICON_SIZE} color={COLORS.TEXT_SECONDARY_ON_TINT} />
                <TextInput
                    ref={inputRef}
                    style={styles.input}
                    value={value}
                    onChangeText={handleChangeText}
                    placeholder={ADDRESS_SEARCH_COPY.PLACEHOLDER}
                    placeholderTextColor={COLORS.TEXT_SECONDARY_ON_TINT}
                    accessibilityLabel={HOME_COPY.addressFieldLabel(name)}
                    autoFocus
                    selectTextOnFocus
                    autoCorrect={false}
                    returnKeyType="done"
                    onSubmitEditing={onDone}
                />
                {value.length > 0 && (
                    <Pressable
                        style={styles.clear}
                        onPress={handleClear}
                        accessibilityRole="button"
                        accessibilityLabel={ADDRESS_SEARCH_COPY.CLEAR}
                        accessibilityHint={ADDRESS_SEARCH_COPY.CLEAR_HINT}
                    >
                        <Ionicons name="close-circle" size={CLEAR_ICON_SIZE} color={COLORS.GRAY} />
                    </Pressable>
                )}
            </View>
            <FlatList
                style={styles.list}
                contentContainerStyle={listContentStyle}
                data={predictions}
                keyExtractor={keyExtractor}
                renderItem={renderItem}
                initialNumToRender={MAX_RESULTS.PREDICTIONS}
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator={false}
                ListEmptyComponent={<SearchStatus status={status} searchedText={searchedText} error={error} />}
            />
        </View>
    );
});

const styles = StyleSheet.create({
    panel: {
        flex: 1,
        paddingTop: SPACING.MEDIUM,
        paddingHorizontal: SPACING.LARGE,
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: HEADER_GAP,
        minHeight: MIN_TOUCH_TARGET,
        marginBottom: SPACING.SMALL,
    },
    title: {
        flex: 1,
        fontSize: TYPE_SCALE.HEADING,
        fontWeight: '700',
        color: COLORS.TEXT,
    },
    done: {
        minWidth: MIN_TOUCH_TARGET,
        minHeight: MIN_TOUCH_TARGET,
        alignItems: 'flex-end',
        justifyContent: 'center',
    },
    pressed: {
        opacity: 0.7,
    },
    doneText: {
        fontSize: TYPE_SCALE.NAME,
        fontWeight: '600',
        color: COLORS.PRIMARY_TEXT,
    },
    field: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: SPACING.SMALL,
        height: FIELD_HEIGHT,
        paddingLeft: SPACING.MEDIUM - SPACING.XS,
        borderRadius: BORDER_RADIUS.LARGE,
        borderWidth: FIELD_BORDER_WIDTH,
        borderColor: COLORS.PRIMARY,
        backgroundColor: COLORS.BACKGROUND,
    },
    input: {
        flex: 1,
        height: '100%',
        paddingVertical: 0,
        fontSize: TYPE_SCALE.NAME,
        color: COLORS.TEXT,
    },
    clear: {
        width: MIN_TOUCH_TARGET,
        height: MIN_TOUCH_TARGET,
        alignItems: 'center',
        justifyContent: 'center',
    },
    list: {
        flex: 1,
        marginTop: SPACING.SMALL,
    },
    listContent: {
        flexGrow: 1,
    },
    status: {
        paddingTop: SPACING.MEDIUM,
        paddingHorizontal: SPACING.XS,
        gap: SPACING.XS,
    },
    statusRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: SPACING.SMALL,
    },
    statusTitle: {
        fontSize: TYPE_SCALE.BODY,
        fontWeight: '600',
        color: COLORS.TEXT,
    },
    statusText: {
        fontSize: TYPE_SCALE.SECONDARY,
        lineHeight: STATUS_LINE_HEIGHT,
        color: COLORS.TEXT_SECONDARY,
    },
});
