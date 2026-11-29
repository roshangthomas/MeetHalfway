import React, { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, HOME_COPY, MIN_TOUCH_TARGET, SHADOWS, SHEET_RADIUS, SPACING, TYPE_SCALE } from '../../constants';
import type { UseParticipantsResult, UserLocationStatus } from '../../hooks';
import type { Location, PlaceCategory, TravelMode } from '../../types';
import { homeTitle } from '../../utils';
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

/** Home's search panel (2a): title, who's meeting, how and where, and "Find the middle". */
export const HomeSheet = React.memo(function HomeSheet(props: HomeSheetProps) {
    const { locationStatus, userLocation, participants } = props;
    const insets = useSafeAreaInsets();
    const contentStyle = useMemo(
        () => [styles.content, { paddingBottom: insets.bottom + SPACING.LARGE }],
        [insets.bottom],
    );
    const isReady = userLocation !== null;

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
                            userLocation={userLocation}
                            onUpdateParticipant={participants.update}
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
