import React, { useCallback, useMemo, useRef, useState } from 'react';
import {
    Animated,
    LayoutChangeEvent,
    NativeScrollEvent,
    NativeSyntheticEvent,
    ScrollView,
    type ScrollViewInstance,
    StyleSheet,
    TouchableOpacity,
    View,
    useWindowDimensions,
} from 'react-native';
import { Image } from 'expo-image';
import { FontAwesome, Ionicons } from '@expo/vector-icons';
import { ACCESSIBILITY_LABELS, BORDER_RADIUS, COLORS, MIN_TOUCH_TARGET, SPACING } from '../constants';
import { hapticLight, type PlaceIconName } from '../utils';

const DEFAULT_HEIGHT = 220;
const IMAGE_TRANSITION_MS = 200;
const PLACEHOLDER_ICON_SIZE = 72;
const DOT_SIZE = 6;
const ACTIVE_DOT_SIZE = 7;
const HEART_BUTTON_SIZE = 36;
const HEART_ICON_SIZE = 20;
/** Inset of the heart from the top-left corner, matching the corner radius. */
const HEART_INSET = 12;
/** Extends the 36pt heart past the 44pt minimum touch target. */
const HEART_HIT_SLOP = { top: SPACING.SMALL, bottom: SPACING.SMALL, left: SPACING.SMALL, right: SPACING.SMALL };
const HEART_POP = { toValue: 1.3, speed: 50, bounciness: 12 } as const;

interface ImageCarouselProps {
    photoUrls?: string[];
    photoUrl?: string;
    /** Shown until a photo has loaded, and when there is none. */
    placeholderIcon?: PlaceIconName;
    height?: number;
    /** Page width until the carousel has been laid out; the measured width is used after that. */
    width?: number;
    isSaved: boolean;
    onToggleSave: () => void;
    showHeart?: boolean;
}

export const ImageCarousel = React.memo<ImageCarouselProps>(({
    photoUrls,
    photoUrl,
    placeholderIcon = 'location',
    height = DEFAULT_HEIGHT,
    width,
    isSaved,
    onToggleSave,
    showHeart = true,
}) => {
    const { width: windowWidth } = useWindowDimensions();
    const [measuredWidth, setMeasuredWidth] = useState<number | null>(null);
    const [activeIndex, setActiveIndex] = useState(0);
    const [visitedPhotos, setVisitedPhotos] = useState<ReadonlySet<string>>(() => new Set());
    const [heartScale] = useState(() => new Animated.Value(1));
    const pages = useRef<ScrollViewInstance>(null);

    // Pages must be exactly as wide as the visible area, or paging drifts (e.g. inside a
    // card with borders, which is narrower than any width passed in).
    const pageWidth = measuredWidth ?? width ?? windowWidth;

    const images = useMemo(() => {
        if (photoUrls && photoUrls.length > 0) {
            return photoUrls;
        }
        return photoUrl ? [photoUrl] : [];
    }, [photoUrls, photoUrl]);

    // The scroll view clamps its offset when the list shrinks.
    const lastIndex = Math.max(images.length - 1, 0);
    if (activeIndex > lastIndex) {
        setActiveIndex(lastIndex);
    }
    const currentIndex = Math.min(activeIndex, lastIndex);

    const handleLayout = useCallback((event: LayoutChangeEvent) => {
        setMeasuredWidth(event.nativeEvent.layout.width);
    }, []);

    const selectPage = (index: number) => {
        const nextIndex = Math.max(0, Math.min(index, lastIndex));
        const photo = images[nextIndex];
        setActiveIndex(nextIndex);
        if (photo) {
            setVisitedPhotos((visited) => visited.has(photo) ? visited : new Set(visited).add(photo));
        }
    };

    const handleScrollEnd = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
        if (pageWidth > 0) {
            selectPage(Math.round(event.nativeEvent.contentOffset.x / pageWidth));
        }
    };

    const handleScrollEndDrag = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
        const { contentOffset, targetContentOffset } = event.nativeEvent;
        const index = Math.round(contentOffset.x / pageWidth);
        // A drag that ends on a page can finish without a momentum event.
        if (Math.abs(contentOffset.x - index * pageWidth) < 0.5
            && Math.abs((targetContentOffset?.x ?? contentOffset.x) - contentOffset.x) < 0.5) {
            selectPage(index);
        }
    };

    const goToPage = (index: number) => {
        selectPage(index);
        pages.current?.scrollTo({ x: index * pageWidth, animated: true });
    };

    const handleToggleSave = useCallback(() => {
        hapticLight();
        Animated.sequence([
            Animated.spring(heartScale, { ...HEART_POP, useNativeDriver: true }),
            Animated.spring(heartScale, { ...HEART_POP, toValue: 1, useNativeDriver: true }),
        ]).start();
        onToggleSave();
    }, [heartScale, onToggleSave]);

    const containerStyle = useMemo(() => [styles.container, { height }], [height]);
    const pageStyle = useMemo(() => [styles.page, { width: pageWidth, height }], [pageWidth, height]);
    const heartStyle = useMemo(() => ({ transform: [{ scale: heartScale }] }), [heartScale]);

    const placeholder = <Ionicons name={placeholderIcon} size={PLACEHOLDER_ICON_SIZE} color={COLORS.PRIMARY_STRONG} />;

    return (
        <View testID="image-carousel" style={containerStyle} onLayout={handleLayout}>
            {images.length > 0 ? (
                <ScrollView
                    ref={pages}
                    testID="image-carousel-pages"
                    horizontal
                    pagingEnabled
                    disableIntervalMomentum
                    removeClippedSubviews={false}
                    showsHorizontalScrollIndicator={false}
                    onScrollEndDrag={handleScrollEndDrag}
                    onMomentumScrollEnd={handleScrollEnd}
                >
                    {images.map((photo, index) => {
                        // Each download is billed, so a page gets its photo only once the user reaches it.
                        const shouldLoad = index === 0 || index === currentIndex || visitedPhotos.has(photo);
                        return (
                            <View key={index} testID="carousel-page" style={pageStyle}>
                                {placeholder}
                                {shouldLoad && (
                                    <Image
                                        source={photo}
                                        style={StyleSheet.absoluteFill}
                                        contentFit="cover"
                                        transition={IMAGE_TRANSITION_MS}
                                        cachePolicy="disk"
                                    />
                                )}
                            </View>
                        );
                    })}
                </ScrollView>
            ) : (
                <View testID="carousel-page" style={pageStyle}>{placeholder}</View>
            )}

            {images.length > 1 && (
                <View
                    style={styles.dots}
                    accessible
                    accessibilityRole="text"
                    accessibilityLabel={ACCESSIBILITY_LABELS.photoPosition(currentIndex + 1, images.length)}
                >
                    {images.map((_, index) => (
                        <View key={index} style={[styles.dot, index === currentIndex && styles.dotActive]} />
                    ))}
                </View>
            )}

            {currentIndex > 0 && (
                <TouchableOpacity
                    style={[styles.photoButton, styles.previousPhotoButton]}
                    accessibilityRole="button"
                    accessibilityLabel={ACCESSIBILITY_LABELS.PREVIOUS_PHOTO}
                    onPress={() => goToPage(currentIndex - 1)}
                >
                    <FontAwesome name="chevron-left" size={16} color={COLORS.WHITE} />
                </TouchableOpacity>
            )}
            {currentIndex < lastIndex && (
                <TouchableOpacity
                    style={[styles.photoButton, styles.nextPhotoButton]}
                    accessibilityRole="button"
                    accessibilityLabel={ACCESSIBILITY_LABELS.NEXT_PHOTO}
                    onPress={() => goToPage(currentIndex + 1)}
                >
                    <FontAwesome name="chevron-right" size={16} color={COLORS.WHITE} />
                </TouchableOpacity>
            )}

            {showHeart && (
                <TouchableOpacity
                    style={styles.heartButton}
                    onPress={handleToggleSave}
                    hitSlop={HEART_HIT_SLOP}
                    accessibilityRole="button"
                    accessibilityLabel={ACCESSIBILITY_LABELS.SAVE_PLACE}
                    accessibilityState={{ selected: isSaved }}
                >
                    <Animated.View style={heartStyle}>
                        <FontAwesome
                            name={isSaved ? 'heart' : 'heart-o'}
                            size={HEART_ICON_SIZE}
                            color={isSaved ? COLORS.HEART : COLORS.WHITE}
                        />
                    </Animated.View>
                </TouchableOpacity>
            )}
        </View>
    );
});

ImageCarousel.displayName = 'ImageCarousel';

const styles = StyleSheet.create({
    container: {
        borderRadius: BORDER_RADIUS.LARGE,
        overflow: 'hidden',
        backgroundColor: COLORS.GRAY_LIGHT,
    },
    page: {
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: COLORS.PRIMARY_LIGHT,
    },
    dots: {
        position: 'absolute',
        bottom: SPACING.SMALL,
        left: 0,
        right: 0,
        flexDirection: 'row',
        justifyContent: 'center',
        alignItems: 'center',
        gap: SPACING.XS,
    },
    dot: {
        width: DOT_SIZE,
        height: DOT_SIZE,
        borderRadius: DOT_SIZE / 2,
        backgroundColor: COLORS.PHOTO_DOT_INACTIVE,
    },
    dotActive: {
        width: ACTIVE_DOT_SIZE,
        height: ACTIVE_DOT_SIZE,
        borderRadius: ACTIVE_DOT_SIZE / 2,
        backgroundColor: COLORS.WHITE,
    },
    photoButton: {
        position: 'absolute',
        top: '50%',
        marginTop: -MIN_TOUCH_TARGET / 2,
        width: MIN_TOUCH_TARGET,
        height: MIN_TOUCH_TARGET,
        borderRadius: MIN_TOUCH_TARGET / 2,
        backgroundColor: COLORS.PHOTO_SCRIM,
        justifyContent: 'center',
        alignItems: 'center',
    },
    previousPhotoButton: {
        left: SPACING.SMALL,
    },
    nextPhotoButton: {
        right: SPACING.SMALL,
    },
    heartButton: {
        position: 'absolute',
        top: HEART_INSET,
        left: HEART_INSET,
        width: HEART_BUTTON_SIZE,
        height: HEART_BUTTON_SIZE,
        borderRadius: HEART_BUTTON_SIZE / 2,
        backgroundColor: COLORS.PHOTO_SCRIM,
        justifyContent: 'center',
        alignItems: 'center',
    },
});
