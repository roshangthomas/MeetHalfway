import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { FontAwesome } from '@expo/vector-icons';
import { BORDER_RADIUS, COLORS, DETAIL_COPY, FONT_SIZES, SPACING } from '../../constants';
import {
    ACTION_ICON_BUTTON_SIZE,
    DETAIL_ICON_SIZE,
    DETAIL_ROW_ICON_SIZE,
    PRESSED_OPACITY,
    PRIMARY_PRESSED_OPACITY,
} from './detailLayout';

interface DetailActionBarProps {
    placeName: string;
    onDirections: () => void;
    onShare: () => void;
    /** Omit when the place has no phone number. */
    onCall?: () => void;
}

/** Bottom bar of the detail screen: directions, share and (when there is a number) call. */
export const DetailActionBar = React.memo<DetailActionBarProps>(({ placeName, onDirections, onShare, onCall }) => (
    <View style={styles.bar}>
        <TouchableOpacity
            style={styles.directionsButton}
            onPress={onDirections}
            activeOpacity={PRIMARY_PRESSED_OPACITY}
            accessibilityRole="button"
            accessibilityLabel={DETAIL_COPY.GET_DIRECTIONS}
            accessibilityHint={DETAIL_COPY.DIRECTIONS_HINT}
        >
            <FontAwesome name="map" size={DETAIL_ICON_SIZE} color={COLORS.WHITE} />
            <Text style={styles.directionsText}>{DETAIL_COPY.GET_DIRECTIONS}</Text>
        </TouchableOpacity>

        <TouchableOpacity
            style={styles.iconButton}
            onPress={onShare}
            activeOpacity={PRESSED_OPACITY}
            accessibilityRole="button"
            accessibilityLabel={DETAIL_COPY.share(placeName)}
            accessibilityHint={DETAIL_COPY.SHARE_HINT}
        >
            <FontAwesome name="share-alt" size={DETAIL_ROW_ICON_SIZE} color={COLORS.PRIMARY} />
        </TouchableOpacity>

        {onCall ? (
            <TouchableOpacity
                style={styles.iconButton}
                onPress={onCall}
                activeOpacity={PRESSED_OPACITY}
                accessibilityRole="button"
                accessibilityLabel={DETAIL_COPY.call(placeName)}
            >
                <FontAwesome name="phone" size={DETAIL_ROW_ICON_SIZE} color={COLORS.PRIMARY} />
            </TouchableOpacity>
        ) : null}
    </View>
));

DetailActionBar.displayName = 'DetailActionBar';

const styles = StyleSheet.create({
    bar: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: SPACING.LARGE,
        paddingVertical: SPACING.MEDIUM,
        borderTopWidth: 1,
        borderTopColor: COLORS.GRAY_LIGHT,
        backgroundColor: COLORS.SURFACE,
        gap: SPACING.SMALL,
    },
    directionsButton: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        // PRIMARY_STRONG: white text on PRIMARY is below 4.5:1.
        backgroundColor: COLORS.PRIMARY_STRONG,
        paddingVertical: SPACING.MEDIUM,
        borderRadius: BORDER_RADIUS.LARGE,
        gap: SPACING.SMALL,
    },
    directionsText: {
        color: COLORS.WHITE,
        fontSize: FONT_SIZES.LARGE,
        fontWeight: '600',
    },
    iconButton: {
        width: ACTION_ICON_BUTTON_SIZE,
        height: ACTION_ICON_BUTTON_SIZE,
        borderRadius: BORDER_RADIUS.LARGE,
        borderWidth: 1,
        borderColor: COLORS.GRAY_LIGHT,
        justifyContent: 'center',
        alignItems: 'center',
    },
});
