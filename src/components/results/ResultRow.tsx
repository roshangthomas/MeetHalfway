import React, { useCallback, useMemo } from 'react';
import { Pressable, StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';
import { Image } from 'expo-image';
import { FontAwesome, Ionicons } from '@expo/vector-icons';
import { BORDER_RADIUS, COLORS, MIN_TOUCH_TARGET, RESULTS_COPY, SPACING, SPLIT_COPY, TYPE_SCALE } from '../../constants';
import type { Restaurant } from '../../types';
import { restaurantMeta, resultRowAccessibilityLabel, saveButtonLabel } from '../../utils/resultsView';
import { TravelSplitBar } from './TravelSplitBar';

const placeholderImage = require('../../../assets/placeholder-restaurant.png');

const ROW_PADDING_VERTICAL = 14;
const ROW_PADDING_HORIZONTAL = SPACING.LARGE;
const THUMBNAIL_SIZE = 76;
const RANK_BADGE_SIZE = 22;
const RANK_BADGE_OFFSET = -6;
const RANK_BADGE_BORDER = 2;
const STAR_SIZE = 12;
const HEART_ICON_SIZE = 22;
const NAME_LINE_HEIGHT = 20;
/** The heart's 44pt target, centred on the name line at the row's right edge. */
const HEART_TOP = ROW_PADDING_VERTICAL + NAME_LINE_HEIGHT / 2 - MIN_TOUCH_TARGET / 2;
const HEART_RIGHT = ROW_PADDING_HORIZONTAL - (MIN_TOUCH_TARGET - HEART_ICON_SIZE) / 2;
/** Keeps the name clear of the heart target, which overlaps the content column. */
const NAME_PADDING_RIGHT = MIN_TOUCH_TARGET + HEART_RIGHT - ROW_PADDING_HORIZONTAL + SPACING.XS;
const IMAGE_TRANSITION_MS = 150;

/** Height of a row at the default text size, before it has been measured. */
export const RESULT_ROW_MIN_HEIGHT = THUMBNAIL_SIZE + 2 * ROW_PADDING_VERTICAL;

export interface ResultRowProps {
    restaurant: Restaurant;
    /** 1-based position in the current list order (matches the map pin). */
    rank: number;
    /** Highlighted row; its rank badge turns blue like the selected pin. */
    isSelected: boolean;
    isSaved: boolean;
    onPress: (restaurant: Restaurant) => void;
    onToggleSaved: (id: string) => void;
    /** Read before the row's own label, e.g. "Selected place". */
    accessibilityLabelPrefix?: string;
    /** Called with the row's id whenever its laid-out height changes. */
    onHeightChange?: (id: string, height: number) => void;
}

/** One result in the Results sheet: thumbnail + rank, name + heart, meta line, travel split. */
export const ResultRow = React.memo(function ResultRow({
    restaurant,
    rank,
    isSelected,
    isSaved,
    onPress,
    onToggleSaved,
    accessibilityLabelPrefix,
    onHeightChange,
}: ResultRowProps) {
    const meta = useMemo(() => restaurantMeta(restaurant), [restaurant]);
    const accessibilityLabel = useMemo(() => {
        const label = resultRowAccessibilityLabel(restaurant, rank);
        return accessibilityLabelPrefix ? `${accessibilityLabelPrefix}${SPLIT_COPY.A11Y_SEPARATOR}${label}` : label;
    }, [restaurant, rank, accessibilityLabelPrefix]);
    const rowState = useMemo(() => ({ selected: isSelected }), [isSelected]);
    const heartState = useMemo(() => ({ checked: isSaved }), [isSaved]);
    const photoSource = useMemo(
        () => (restaurant.photoUrls[0] ? { uri: restaurant.photoUrls[0] } : placeholderImage),
        [restaurant.photoUrls],
    );
    const handlePress = useCallback(() => onPress(restaurant), [onPress, restaurant]);
    const handleToggleSaved = useCallback(() => onToggleSaved(restaurant.id), [onToggleSaved, restaurant.id]);
    const handleLayout = useCallback(
        (event: LayoutChangeEvent) => onHeightChange?.(restaurant.id, event.nativeEvent.layout.height),
        [onHeightChange, restaurant.id],
    );

    return (
        <View testID="result-row" style={[styles.row, isSelected && styles.rowSelected]} onLayout={handleLayout}>
            <Pressable
                style={({ pressed }) => [styles.content, pressed && styles.pressed]}
                onPress={handlePress}
                accessibilityRole="button"
                accessibilityLabel={accessibilityLabel}
                accessibilityHint={RESULTS_COPY.OPEN_DETAILS_HINT}
                accessibilityState={rowState}
            >
                <View>
                    <Image
                        source={photoSource}
                        placeholder={placeholderImage}
                        style={styles.thumbnail}
                        contentFit="cover"
                        cachePolicy="disk"
                        transition={IMAGE_TRANSITION_MS}
                        accessible={false}
                    />
                    <View testID="rank-badge" style={[styles.rankBadge, isSelected && styles.rankBadgeSelected]}>
                        <Text allowFontScaling={false} style={[styles.rankText, isSelected && styles.rankTextSelected]}>
                            {rank}
                        </Text>
                    </View>
                </View>
                <View style={styles.details}>
                    <Text style={styles.name} numberOfLines={1}>
                        {restaurant.name}
                    </Text>
                    <View style={styles.metaRow}>
                        {meta.ratingText !== null && (
                            <>
                                <FontAwesome testID="rating-star" name="star" size={STAR_SIZE} color={COLORS.TEXT} />
                                <Text style={styles.rating}>{meta.ratingText}</Text>
                            </>
                        )}
                        <Text style={styles.meta} numberOfLines={1}>
                            {meta.detailsText}
                        </Text>
                    </View>
                    <TravelSplitBar travel={restaurant.travel} />
                </View>
            </Pressable>
            <Pressable
                style={styles.heart}
                onPress={handleToggleSaved}
                accessibilityRole="togglebutton"
                accessibilityLabel={saveButtonLabel(restaurant.name)}
                accessibilityState={heartState}
            >
                <Ionicons
                    name={isSaved ? 'heart' : 'heart-outline'}
                    size={HEART_ICON_SIZE}
                    color={isSaved ? COLORS.HEART : COLORS.TEXT_SECONDARY}
                />
            </Pressable>
        </View>
    );
});

const styles = StyleSheet.create({
    row: {
        backgroundColor: COLORS.SURFACE,
        borderBottomWidth: StyleSheet.hairlineWidth,
        borderBottomColor: COLORS.SKELETON,
    },
    rowSelected: {
        backgroundColor: COLORS.SELECTED_ROW,
    },
    content: {
        flexDirection: 'row',
        gap: ROW_PADDING_VERTICAL,
        paddingVertical: ROW_PADDING_VERTICAL,
        paddingHorizontal: ROW_PADDING_HORIZONTAL,
    },
    pressed: {
        opacity: 0.7,
    },
    thumbnail: {
        width: THUMBNAIL_SIZE,
        height: THUMBNAIL_SIZE,
        borderRadius: BORDER_RADIUS.LARGE,
        backgroundColor: COLORS.BACKGROUND,
    },
    rankBadge: {
        position: 'absolute',
        top: RANK_BADGE_OFFSET,
        left: RANK_BADGE_OFFSET,
        minWidth: RANK_BADGE_SIZE,
        height: RANK_BADGE_SIZE,
        borderRadius: RANK_BADGE_SIZE / 2,
        borderWidth: RANK_BADGE_BORDER,
        borderColor: COLORS.WHITE,
        backgroundColor: COLORS.WHITE,
        alignItems: 'center',
        justifyContent: 'center',
    },
    rankBadgeSelected: {
        backgroundColor: COLORS.PRIMARY_STRONG,
    },
    rankText: {
        fontSize: TYPE_SCALE.LABEL,
        fontWeight: '700',
        color: COLORS.TEXT,
    },
    rankTextSelected: {
        color: COLORS.WHITE,
    },
    details: {
        flex: 1,
        justifyContent: 'center',
    },
    name: {
        fontSize: TYPE_SCALE.NAME,
        lineHeight: NAME_LINE_HEIGHT,
        fontWeight: '600',
        color: COLORS.TEXT,
        paddingRight: NAME_PADDING_RIGHT,
    },
    metaRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: SPACING.XS,
        marginTop: SPACING.XS / 2,
    },
    rating: {
        fontSize: TYPE_SCALE.META,
        fontWeight: '600',
        color: COLORS.TEXT,
    },
    meta: {
        flexShrink: 1,
        fontSize: TYPE_SCALE.META,
        color: COLORS.TEXT_SECONDARY_ON_TINT,
    },
    heart: {
        position: 'absolute',
        top: HEART_TOP,
        right: HEART_RIGHT,
        width: MIN_TOUCH_TARGET,
        height: MIN_TOUCH_TARGET,
        alignItems: 'center',
        justifyContent: 'center',
    },
});
