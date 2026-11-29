import React, { useCallback, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { FontAwesome } from '@expo/vector-icons';
import { BORDER_RADIUS, COLORS, DETAIL_COPY, FONT_SIZES, MIN_TOUCH_TARGET, SPACING } from '../../constants';
import { getTodayDescriptionIndex, getTodayHoursText, splitWeekdayDescription } from '../../utils';
import type { OpeningHours } from '../../types';
import { DETAIL_ICON_SIZE, PRESSED_OPACITY } from './detailLayout';

interface BusinessHoursProps {
    openingHours: OpeningHours | null | undefined;
    /** The venue's offset from UTC, so "today" is the venue's day rather than the device's. */
    utcOffsetMinutes: number | null | undefined;
}

/** Today's hours, expandable to the whole week with today's row highlighted. Nothing when hours are unknown. */
export const BusinessHours = React.memo<BusinessHoursProps>(({ openingHours, utcOffsetMinutes }) => {
    const [isExpanded, setIsExpanded] = useState(false);
    const toggleExpanded = useCallback(() => setIsExpanded((expanded) => !expanded), []);

    const weekdayDescriptions = openingHours?.weekdayDescriptions ?? [];
    if (weekdayDescriptions.length === 0) {
        return null;
    }

    const now = new Date();
    const todayHours = getTodayHoursText(openingHours, utcOffsetMinutes, now);
    const todayIndex = getTodayDescriptionIndex(openingHours, utcOffsetMinutes, now);
    const lastIndex = weekdayDescriptions.length - 1;

    return (
        <View style={styles.section}>
            <TouchableOpacity
                style={styles.header}
                onPress={toggleExpanded}
                activeOpacity={PRESSED_OPACITY}
                accessibilityRole="button"
                accessibilityLabel={DETAIL_COPY.a11yHoursToggle(todayHours)}
                accessibilityHint={DETAIL_COPY.HOURS_TOGGLE_HINT}
                accessibilityState={{ expanded: isExpanded }}
            >
                <View style={styles.headerLeft}>
                    <FontAwesome name="clock-o" size={DETAIL_ICON_SIZE} color={COLORS.TEXT_SECONDARY} />
                    <Text style={styles.todayHoursText}>{DETAIL_COPY.todayHours(todayHours)}</Text>
                </View>
                <View style={styles.toggle}>
                    <Text style={styles.toggleText}>
                        {isExpanded ? DETAIL_COPY.HIDE_HOURS : DETAIL_COPY.SEE_ALL_HOURS}
                    </Text>
                    <FontAwesome
                        name={isExpanded ? 'chevron-up' : 'chevron-down'}
                        size={FONT_SIZES.SMALL}
                        color={COLORS.PRIMARY_TEXT}
                    />
                </View>
            </TouchableOpacity>

            {isExpanded && (
                <View style={styles.week}>
                    {weekdayDescriptions.map((description, index) => {
                        const { day, hours } = splitWeekdayDescription(description);
                        const isToday = index === todayIndex;
                        return (
                            <View
                                key={index}
                                style={[styles.row, isToday && styles.todayRow, index === lastIndex && styles.lastRow]}
                                accessible
                                accessibilityLabel={
                                    isToday ? DETAIL_COPY.a11yTodayHoursRow(day, hours) : DETAIL_COPY.a11yHoursRow(day, hours)
                                }
                            >
                                <Text style={[styles.dayText, isToday && styles.todayText]}>{day}</Text>
                                <Text style={[styles.timeText, isToday && styles.todayText]}>{hours}</Text>
                            </View>
                        );
                    })}
                </View>
            )}
        </View>
    );
});

BusinessHours.displayName = 'BusinessHours';

const styles = StyleSheet.create({
    section: {
        marginBottom: SPACING.XS,
    },
    header: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        minHeight: MIN_TOUCH_TARGET,
        paddingVertical: SPACING.SMALL,
    },
    headerLeft: {
        flexDirection: 'row',
        alignItems: 'center',
        flexShrink: 1,
        gap: SPACING.MEDIUM,
    },
    todayHoursText: {
        flexShrink: 1,
        fontSize: FONT_SIZES.MEDIUM,
        color: COLORS.TEXT,
        fontWeight: '500',
    },
    toggle: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: SPACING.XS,
        marginLeft: SPACING.SMALL,
    },
    toggleText: {
        fontSize: FONT_SIZES.MEDIUM,
        color: COLORS.PRIMARY_TEXT,
        fontWeight: '500',
    },
    week: {
        marginTop: SPACING.SMALL,
        borderRadius: BORDER_RADIUS.MEDIUM,
        backgroundColor: COLORS.BACKGROUND,
        overflow: 'hidden',
    },
    row: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        paddingVertical: SPACING.SMALL,
        paddingHorizontal: SPACING.MEDIUM,
        borderBottomWidth: 1,
        borderBottomColor: COLORS.GRAY_LIGHT,
    },
    lastRow: {
        borderBottomWidth: 0,
    },
    todayRow: {
        backgroundColor: COLORS.PRIMARY_LIGHT,
    },
    dayText: {
        fontSize: FONT_SIZES.MEDIUM,
        color: COLORS.TEXT,
        fontWeight: '500',
        width: '40%',
    },
    timeText: {
        fontSize: FONT_SIZES.MEDIUM,
        color: COLORS.TEXT_SECONDARY_ON_TINT,
        width: '60%',
        textAlign: 'right',
    },
    // Highlighted by the row tint and weight: no small coloured text meets 4.5:1 on PRIMARY_LIGHT.
    todayText: {
        color: COLORS.TEXT,
        fontWeight: '700',
    },
});
