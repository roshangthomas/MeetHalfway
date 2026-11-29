import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { BORDER_RADIUS, COLORS, FONT_SIZES, LOCATION_COPY, MIN_TOUCH_TARGET, SHADOWS, SPACING, TYPE_SCALE } from '../../constants';
import { LOCATION_ICON_SIZE, STEP_BADGE_SIZE } from './locationLayout';

type IoniconName = React.ComponentProps<typeof Ionicons>['name'];

interface PermissionStepCardProps {
    step: number;
    title: string;
    actionLabel: string;
    actionHint: string;
    actionIcon: IoniconName;
    onAction: () => void;
    linkLabel: string;
    linkHint: string;
    onLinkPress: () => void;
}

/** One numbered step of the location permission flow: a primary action and a text link. */
export const PermissionStepCard = React.memo<PermissionStepCardProps>(
    ({ step, title, actionLabel, actionHint, actionIcon, onAction, linkLabel, linkHint, onLinkPress }) => (
        <View style={styles.card}>
            <View style={styles.header} accessible accessibilityRole="header" accessibilityLabel={LOCATION_COPY.a11yStep(step, title)}>
                <View style={styles.stepBadge}>
                    <Text style={styles.stepNumber}>{step}</Text>
                </View>
                <Text style={styles.title}>{title}</Text>
            </View>

            <TouchableOpacity
                style={styles.actionButton}
                onPress={onAction}
                accessibilityRole="button"
                accessibilityLabel={actionLabel}
                accessibilityHint={actionHint}
            >
                <Ionicons name={actionIcon} size={LOCATION_ICON_SIZE} color={COLORS.WHITE} />
                <Text style={styles.actionText}>{actionLabel}</Text>
            </TouchableOpacity>

            <TouchableOpacity
                style={styles.link}
                onPress={onLinkPress}
                accessibilityRole="button"
                accessibilityLabel={linkLabel}
                accessibilityHint={linkHint}
            >
                <Text style={styles.linkText}>{linkLabel}</Text>
            </TouchableOpacity>
        </View>
    )
);

PermissionStepCard.displayName = 'PermissionStepCard';

const styles = StyleSheet.create({
    card: {
        backgroundColor: COLORS.SURFACE,
        borderRadius: BORDER_RADIUS.LARGE,
        padding: SPACING.MEDIUM,
        marginBottom: SPACING.MEDIUM,
        ...SHADOWS.SMALL,
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: SPACING.SMALL,
    },
    // PRIMARY_STRONG: white text on PRIMARY is below 4.5:1.
    stepBadge: {
        width: STEP_BADGE_SIZE,
        height: STEP_BADGE_SIZE,
        borderRadius: STEP_BADGE_SIZE / 2,
        backgroundColor: COLORS.PRIMARY_STRONG,
        justifyContent: 'center',
        alignItems: 'center',
        marginRight: SPACING.SMALL,
    },
    stepNumber: {
        color: COLORS.WHITE,
        fontWeight: '700',
        fontSize: FONT_SIZES.MEDIUM,
    },
    title: {
        flexShrink: 1,
        fontSize: FONT_SIZES.LARGE,
        fontWeight: '600',
        color: COLORS.TEXT,
    },
    actionButton: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: SPACING.SMALL,
        minHeight: MIN_TOUCH_TARGET,
        marginTop: SPACING.SMALL,
        marginBottom: SPACING.SMALL,
        paddingVertical: SPACING.SMALL,
        borderRadius: BORDER_RADIUS.LARGE,
        backgroundColor: COLORS.PRIMARY_STRONG,
    },
    actionText: {
        color: COLORS.WHITE,
        fontSize: TYPE_SCALE.BODY,
        fontWeight: '600',
    },
    link: {
        alignSelf: 'center',
        justifyContent: 'center',
        minHeight: MIN_TOUCH_TARGET,
        paddingHorizontal: SPACING.MEDIUM,
    },
    linkText: {
        color: COLORS.PRIMARY_TEXT,
        fontSize: TYPE_SCALE.META,
        fontWeight: '500',
        textDecorationLine: 'underline',
    },
});
