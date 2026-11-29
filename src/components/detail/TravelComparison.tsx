import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { FontAwesome } from '@expo/vector-icons';
import {
    BORDER_RADIUS,
    COLORS,
    DETAIL_COPY,
    FONT_SIZES,
    INFO_MESSAGES,
    PARTICIPANT_COLORS,
    SEARCH_COPY,
    SPACING,
} from '../../constants';
import { TRAVEL_MODE_ICONS } from '../../utils';
import type { Participant, ParticipantTravel, TravelMode } from '../../types';
import { FairnessBadge } from '../FairnessBadge';
import { DETAIL_ICON_SIZE } from './detailLayout';

interface TravelComparisonProps {
    /** Same order as `participants`; index 0 is the user. */
    travel: ParticipantTravel[];
    participants: Participant[];
    travelMode: TravelMode;
    maxTimeDifference: number | null;
}

const participantName = (participants: Participant[], index: number): string =>
    participants[index]?.name || (index === 0 ? SEARCH_COPY.YOU : SEARCH_COPY.THEM);

const participantColor = (index: number): string =>
    PARTICIPANT_COLORS[index] ?? PARTICIPANT_COLORS[PARTICIPANT_COLORS.length - 1];

/** One card per person with their travel time and distance, and how fair the split is. */
export const TravelComparison = React.memo<TravelComparisonProps>(
    ({ travel, participants, travelMode, maxTimeDifference }) => {
        if (travel.length === 0) {
            return null;
        }

        return (
            <View>
                <Text style={styles.title} accessibilityRole="header">
                    {DETAIL_COPY.TRAVEL_COMPARISON}
                </Text>
                <View style={styles.cards}>
                    {travel.map((leg, index) => {
                        const name = participantName(participants, index);
                        return (
                            <View
                                key={index}
                                style={styles.card}
                                accessible
                                accessibilityLabel={DETAIL_COPY.a11yTravel(
                                    name,
                                    leg.durationText ?? INFO_MESSAGES.TRAVEL_TIME_UNKNOWN,
                                    leg.distanceText
                                )}
                            >
                                <View style={styles.cardHeader}>
                                    <FontAwesome
                                        name={TRAVEL_MODE_ICONS[travelMode]}
                                        size={DETAIL_ICON_SIZE}
                                        color={participantColor(index)}
                                    />
                                    <Text style={styles.name}>{name}</Text>
                                </View>
                                <Text style={styles.duration}>{leg.durationText ?? INFO_MESSAGES.UNKNOWN_VALUE}</Text>
                                {leg.distanceText ? <Text style={styles.distance}>{leg.distanceText}</Text> : null}
                            </View>
                        );
                    })}
                </View>
                <View style={styles.fairnessRow}>
                    <FairnessBadge maxTimeDifference={maxTimeDifference} />
                </View>
            </View>
        );
    }
);

TravelComparison.displayName = 'TravelComparison';

const styles = StyleSheet.create({
    title: {
        fontSize: FONT_SIZES.LARGE,
        fontWeight: '600',
        color: COLORS.TEXT,
        marginBottom: SPACING.MEDIUM,
    },
    cards: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: SPACING.MEDIUM,
    },
    card: {
        flex: 1,
        minWidth: '40%',
        backgroundColor: COLORS.BACKGROUND,
        borderRadius: BORDER_RADIUS.LARGE,
        padding: SPACING.MEDIUM,
        alignItems: 'center',
    },
    cardHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: SPACING.SMALL,
        marginBottom: SPACING.SMALL,
    },
    name: {
        fontSize: FONT_SIZES.MEDIUM,
        fontWeight: '600',
        color: COLORS.TEXT,
    },
    duration: {
        fontSize: FONT_SIZES.XL,
        fontWeight: '700',
        color: COLORS.TEXT,
    },
    distance: {
        fontSize: FONT_SIZES.SMALL,
        color: COLORS.TEXT_SECONDARY_ON_TINT,
        marginTop: SPACING.XS,
    },
    fairnessRow: {
        alignItems: 'center',
        marginTop: SPACING.MEDIUM,
    },
});
