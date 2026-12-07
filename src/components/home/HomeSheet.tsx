import React, { useCallback, useMemo, useState } from 'react';
import {
    Keyboard,
    LayoutAnimation,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    View,
    type LayoutChangeEvent,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, HOME_COPY, MIN_TOUCH_TARGET, SHADOWS, SHEET_RADIUS, SPACING, TYPE_SCALE } from '../../constants';
import { useDismissOnBack, useReduceMotion, type UseParticipantsResult, type UserLocationStatus } from '../../hooks';
import type { Location, PlaceCategory, TravelMode } from '../../types';
import { homeTitle, participantLabel } from '../../utils';
import { AddressSearchPanel } from './AddressSearchPanel';
import { FindButton } from './FindButton';
import { DetectingLocation, LocationUnavailable } from './LocationStatus';
import { PrecisionBanner } from './PrecisionBanner';
import { PreferencePills } from './PreferencePills';
import { RouteBlock } from './RouteBlock';

const GRABBER_WIDTH = 36;
const GRABBER_HEIGHT = 5;
const TITLE_LINE_HEIGHT = 31;
/** -0.02em at 26pt. */
const TITLE_LETTER_SPACING = -0.52;
const ADD_ICON_SIZE = 20;
/** The sheet never covers more than this share of the screen; its content scrolls instead. */
const MAX_SHEET_HEIGHT = '75%';
/** Opening and closing the address search: the sheet grows or shrinks instead of jumping. */
const SEARCH_TRANSITION = LayoutAnimation.create(220, LayoutAnimation.Types.easeInEaseOut, LayoutAnimation.Properties.opacity);

export interface HomeSheetProps {
    locationStatus: UserLocationStatus;
    userLocation: Location | null;
    /** Text for the "You" row (the chosen address, or "Current Location"). */
    userAddressText: string;
    locationError: string | null;
    showPrecisionBanner: boolean;
    onRequestPreciseLocation: () => void;
    onRetryLocation: () => void;
    onEnterLocationManually: () => void;
    onChangeLocation: () => void;
    participants: UseParticipantsResult;
    onAddParticipant: () => void;
    onRemoveParticipant: (id: string) => void;
    travelMode: TravelMode;
    categories: readonly PlaceCategory[];
    onOpenTravelMode: () => void;
    onOpenCategories: () => void;
    onFind: () => void;
    onLayout?: (event: LayoutChangeEvent) => void;
}

/**
 * Home's search panel (2a): title, who's meeting, how and where, and "Find the middle".
 * Tapping a person's row swaps the content for that person's address search.
 */
export const HomeSheet = React.memo(function HomeSheet(props: HomeSheetProps) {
    const { locationStatus, userLocation, participants } = props;
    const { update } = participants;
    const insets = useSafeAreaInsets();
    const isReduceMotionEnabled = useReduceMotion();
    const [editingId, setEditingId] = useState<string | null>(null);
    const contentStyle = useMemo(
        () => [styles.content, { paddingBottom: insets.bottom + SPACING.LARGE }],
        [insets.bottom],
    );
    const searchSheetStyle = useMemo(
        () => [styles.sheet, styles.searchSheet, { marginTop: insets.top + SPACING.SMALL }],
        [insets.top],
    );
    const isReady = userLocation !== null;
    const editingIndex = participants.participants.findIndex((participant) => participant.id === editingId);
    const editing = editingIndex >= 0 ? participants.participants[editingIndex] : null;

    const animateSheet = useCallback(() => {
        if (!isReduceMotionEnabled) LayoutAnimation.configureNext(SEARCH_TRANSITION);
    }, [isReduceMotionEnabled]);

    const openSearch = useCallback(
        (id: string) => {
            animateSheet();
            setEditingId(id);
        },
        [animateSheet],
    );

    const closeSearch = useCallback(() => {
        Keyboard.dismiss();
        animateSheet();
        setEditingId(null);
    }, [animateSheet]);

    useDismissOnBack(editing !== null, closeSearch);

    const handleSearchTextChange = useCallback(
        (address: string) => {
            if (editingId) update(editingId, { address, placeId: null, sessionToken: null });
        },
        [update, editingId],
    );

    const handleSelectPlace = useCallback(
        (placeId: string, address: string, sessionToken: string) => {
            if (editingId) update(editingId, { placeId, address, sessionToken });
            closeSearch();
        },
        [update, editingId, closeSearch],
    );

    if (editing) {
        // No onLayout: the map keeps the padding of the collapsed sheet it will return to.
        return (
            <View testID="home-sheet" style={searchSheetStyle}>
                <AddressSearchPanel
                    name={participantLabel(editingIndex + 1, participants.participants.length + 1)}
                    position={editingIndex + 1}
                    value={editing.address}
                    userLocation={userLocation}
                    onChangeText={handleSearchTextChange}
                    onSelectPlace={handleSelectPlace}
                    onDone={closeSearch}
                />
            </View>
        );
    }

    return (
        <View testID="home-sheet" style={styles.sheet} onLayout={props.onLayout}>
            <ScrollView
                contentContainerStyle={contentStyle}
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator={false}
                bounces={false}
            >
                <View style={styles.grabber} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" />
                {props.showPrecisionBanner && <PrecisionBanner onPress={props.onRequestPreciseLocation} />}
                <Text style={styles.title} accessibilityRole="header">
                    {homeTitle(participants.participants.length)}
                </Text>
                {locationStatus === 'loading' && !isReady && <DetectingLocation />}
                {locationStatus === 'unavailable' && !isReady && (
                    <LocationUnavailable
                        message={props.locationError}
                        onRetry={props.onRetryLocation}
                        onEnterManually={props.onEnterLocationManually}
                    />
                )}
                {isReady && (
                    <>
                        <RouteBlock
                            userAddress={props.userAddressText}
                            onChangeLocation={props.onChangeLocation}
                            participants={participants.participants}
                            onEditParticipant={openSearch}
                            onRemoveParticipant={props.onRemoveParticipant}
                        />
                        {participants.canAdd && (
                            <Pressable
                                style={({ pressed }) => [styles.addPerson, pressed && styles.pressed]}
                                onPress={props.onAddParticipant}
                                accessibilityRole="button"
                                accessibilityLabel={HOME_COPY.ADD_PERSON}
                                accessibilityHint={HOME_COPY.ADD_PERSON_HINT}
                            >
                                <Ionicons name="add-circle-outline" size={ADD_ICON_SIZE} color={COLORS.PRIMARY_TEXT} />
                                <Text style={styles.addPersonText}>{HOME_COPY.ADD_PERSON}</Text>
                            </Pressable>
                        )}
                        <PreferencePills
                            travelMode={props.travelMode}
                            categories={props.categories}
                            onOpenTravelMode={props.onOpenTravelMode}
                            onOpenCategories={props.onOpenCategories}
                        />
                        <FindButton isDisabled={!participants.isComplete} onPress={props.onFind} />
                    </>
                )}
            </ScrollView>
        </View>
    );
});

const styles = StyleSheet.create({
    // In normal flow at the bottom of its (keyboard-avoiding) parent, so the padding iOS
    // adds for the keyboard lifts it; an absolutely positioned sheet would stay put.
    // flexShrink lets it give way to the keyboard; its ScrollView then scrolls.
    sheet: {
        flexShrink: 1,
        maxHeight: MAX_SHEET_HEIGHT,
        backgroundColor: COLORS.SURFACE,
        borderTopLeftRadius: SHEET_RADIUS,
        borderTopRightRadius: SHEET_RADIUS,
        ...SHADOWS.SHEET,
    },
    // Address search: the sheet fills the space above the keyboard, up to the status bar.
    searchSheet: {
        flex: 1,
        maxHeight: '100%',
    },
    content: {
        paddingTop: SPACING.SMALL + SPACING.XS / 2,
        paddingHorizontal: SPACING.LARGE,
        gap: SPACING.LARGE,
    },
    grabber: {
        alignSelf: 'center',
        width: GRABBER_WIDTH,
        height: GRABBER_HEIGHT,
        borderRadius: GRABBER_HEIGHT / 2,
        backgroundColor: COLORS.GRAY_LIGHT,
    },
    title: {
        fontSize: TYPE_SCALE.DISPLAY,
        lineHeight: TITLE_LINE_HEIGHT,
        letterSpacing: TITLE_LETTER_SPACING,
        fontWeight: '700',
        color: COLORS.TEXT,
    },
    addPerson: {
        flexDirection: 'row',
        alignItems: 'center',
        alignSelf: 'flex-start',
        gap: SPACING.XS + SPACING.XS / 2,
        minHeight: MIN_TOUCH_TARGET,
        marginVertical: -SPACING.SMALL - SPACING.XS,
    },
    pressed: {
        opacity: 0.7,
    },
    addPersonText: {
        fontSize: TYPE_SCALE.SECONDARY,
        fontWeight: '600',
        color: COLORS.PRIMARY_TEXT,
    },
});
