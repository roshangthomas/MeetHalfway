import React from 'react';
import { StyleSheet, Text, TouchableOpacity } from 'react-native';
import { FontAwesome } from '@expo/vector-icons';
import { COLORS, FONT_SIZES, MIN_TOUCH_TARGET, SPACING } from '../../constants';
import { BODY_LINE_HEIGHT, DETAIL_ROW_ICON_SIZE, DETAIL_ROW_ICON_WIDTH, PRESSED_OPACITY } from './detailLayout';

interface DetailLinkRowProps {
    icon: 'map-marker' | 'phone';
    text: string;
    onPress: () => void;
    accessibilityLabel: string;
    accessibilityHint?: string;
    /** Phone numbers read as links; addresses as plain text. */
    variant?: 'default' | 'link';
}

/** A tappable detail line (address, phone number) with an icon and a chevron. */
export const DetailLinkRow = React.memo<DetailLinkRowProps>(
    ({ icon, text, onPress, accessibilityLabel, accessibilityHint, variant = 'default' }) => (
        <TouchableOpacity
            style={styles.row}
            onPress={onPress}
            activeOpacity={PRESSED_OPACITY}
            accessibilityRole="button"
            accessibilityLabel={accessibilityLabel}
            accessibilityHint={accessibilityHint}
        >
            <FontAwesome name={icon} size={DETAIL_ROW_ICON_SIZE} color={COLORS.PRIMARY} style={styles.icon} />
            <Text style={[styles.text, variant === 'link' && styles.linkText]} numberOfLines={2}>
                {text}
            </Text>
            <FontAwesome name="chevron-right" size={FONT_SIZES.MEDIUM} color={COLORS.GRAY} />
        </TouchableOpacity>
    )
);

DetailLinkRow.displayName = 'DetailLinkRow';

const styles = StyleSheet.create({
    row: {
        flexDirection: 'row',
        alignItems: 'center',
        minHeight: MIN_TOUCH_TARGET,
        paddingVertical: SPACING.SMALL,
    },
    icon: {
        width: DETAIL_ROW_ICON_WIDTH,
        textAlign: 'center',
        marginRight: SPACING.MEDIUM,
    },
    text: {
        flex: 1,
        fontSize: FONT_SIZES.MEDIUM,
        color: COLORS.TEXT,
        lineHeight: BODY_LINE_HEIGHT,
    },
    linkText: {
        color: COLORS.PRIMARY_TEXT,
        fontWeight: '500',
    },
});
