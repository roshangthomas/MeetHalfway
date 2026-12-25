import React, { useCallback, useMemo, useRef, useState } from 'react';
import { StyleSheet, Text, useWindowDimensions, View, type ListRenderItem } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import BottomSheet, { BottomSheetFlatList, type BottomSheetFlatListMethods } from '@gorhom/bottom-sheet';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { ErrorBoundary } from '../components/ErrorBoundary';
import { FilterModal } from '../components/FilterModal';
import { NoFilterMatches } from '../components/results/NoFilterMatches';
import { ResultRow } from '../components/results/ResultRow';
import { ResultsMap } from '../components/results/ResultsMap';
import { ResultsSheetHandle } from '../components/results/ResultsSheetHandle';
import { ResultsSummaryBar } from '../components/results/ResultsSummaryBar';
import { ShowMoreFooter } from '../components/results/ShowMoreFooter';
import { SortChips } from '../components/results/SortChips';
import { useMoreResults } from '../components/results/useMoreResults';
import { usePinnedResult } from '../components/results/usePinnedResult';
import { useResultSelection } from '../components/results/useResultSelection';
import {
    RESULTS_DEFAULT_SHEET_FRACTION,
    RESULTS_DEFAULT_SNAP_INDEX,
    RESULTS_SNAP_POINTS,
} from '../components/results/resultsSheet';
import { COLORS, RESULTS_COPY, SHADOWS, SHEET_RADIUS, SPACING, TYPE_SCALE } from '../constants';
import { useSavedPlaces } from '../hooks';
import type { Restaurant, RootStackParamList, SortOption } from '../types';
import {
    countActiveFilters,
    DEFAULT_RESULT_FILTERS,
    filterRestaurants,
    hapticLight,
    hapticSelection,
    logger,
    placesCountTitle,
    sortRestaurants,
    type RestaurantFilters,
} from '../utils';

type ResultsScreenProps = NativeStackScreenProps<RootStackParamList, 'Results'>;

/** Gap between the safe-area top and the floating summary bar. */
const SUMMARY_BAR_TOP_GAP = SPACING.XS;
/** Approximate summary bar height, kept clear when framing the map. */
const SUMMARY_BAR_HEIGHT = 52;
const SUMMARY_BAR_SIDE = 12;
const LIST_WINDOW_SIZE = 10;
const VIEWABILITY_CONFIG = { itemVisiblePercentThreshold: 60 };
const NO_CATEGORIES: never[] = [];

const keyExtractor = (restaurant: Restaurant) => restaurant.id;

export const ResultsScreen = ({ route, navigation }: ResultsScreenProps) => {
    const { participants, searchCenter, travelMode, categories = NO_CATEGORIES } = route.params;
    const { restaurants, hasMore, isLoadingMore, moreError, showMore } = useMoreResults(route.params);
    const insets = useSafeAreaInsets();
    const { height: windowHeight } = useWindowDimensions();
    const listRef = useRef<BottomSheetFlatListMethods>(null);
    const [sortOption, setSortOption] = useState<SortOption>('recommended');
    const [filters, setFilters] = useState<RestaurantFilters>(DEFAULT_RESULT_FILTERS);
    const [isFilterModalVisible, setIsFilterModalVisible] = useState(false);
    const { savedIds, toggleSaved } = useSavedPlaces();

    const visibleRestaurants = useMemo(
        () => sortRestaurants(filterRestaurants(restaurants, filters), sortOption),
        [restaurants, filters, sortOption],
    );
    const visibleIds = useMemo(() => visibleRestaurants.map(keyExtractor), [visibleRestaurants]);
    const { selectedId, selectFromPin, onListDragStart, onViewableItemsChanged, resetSelection } =
        useResultSelection(visibleIds);
    const pinned = usePinnedResult({ listRef, visibleIds, selectedId, windowHeight });
    const { showRow, showTopOfList: showTopOfPinnedList, takeOverFromDrag, onRowHeightChange } = pinned;
    const pinnedIndex = pinned.pinnedId === null ? -1 : visibleIds.indexOf(pinned.pinnedId);
    const pinnedRestaurant = pinnedIndex >= 0 ? visibleRestaurants[pinnedIndex] : null;
    const activeFilterCount = countActiveFilters(filters);

    const summaryBarPosition = useMemo(() => ({ top: insets.top + SUMMARY_BAR_TOP_GAP }), [insets.top]);
    const mapInsets = useMemo(
        () => ({
            top: insets.top + SUMMARY_BAR_TOP_GAP + SUMMARY_BAR_HEIGHT,
            bottom: windowHeight * RESULTS_DEFAULT_SHEET_FRACTION,
        }),
        [insets.top, windowHeight],
    );
    const listContentStyle = useMemo(() => ({ paddingBottom: insets.bottom }), [insets.bottom]);
    const listExtraData = useMemo(() => ({ selectedId, savedIds }), [selectedId, savedIds]);

    const showTopOfList = useCallback(() => {
        resetSelection();
        showTopOfPinnedList();
    }, [resetSelection, showTopOfPinnedList]);

    const handleShowMore = useCallback(() => {
        const addPlaces = async () => {
            if (await showMore()) showTopOfList();
        };
        addPlaces().catch((error: unknown) => logger.error('Show more failed:', error));
    }, [showMore, showTopOfList]);

    const handleSortChange = useCallback(
        (option: SortOption) => {
            hapticSelection();
            setSortOption(option);
            showTopOfList();
        },
        [showTopOfList],
    );

    const handleOpenFilters = useCallback(() => {
        hapticSelection();
        setIsFilterModalVisible(true);
    }, []);

    const handleCloseFilters = useCallback(() => setIsFilterModalVisible(false), []);

    const handleApplyFilters = useCallback(
        (nextFilters: RestaurantFilters) => {
            setFilters(nextFilters);
            setIsFilterModalVisible(false);
            showTopOfList();
        },
        [showTopOfList],
    );

    const handlePinPress = useCallback(
        (id: string) => {
            hapticSelection();
            selectFromPin(id);
            showRow(id);
        },
        [selectFromPin, showRow],
    );

    // Below the top snap a list drag moves the sheet: keep the pin and the tapped place selected.
    const handleListDragStart = useCallback(() => {
        if (takeOverFromDrag()) {
            onListDragStart();
        }
    }, [takeOverFromDrag, onListDragStart]);

    // Rows have no fixed height (text scales), so far rows may not be measured yet.
    const handleScrollToIndexFailed = useCallback(
        ({ index, averageItemLength }: { index: number; averageItemLength: number }) => {
            listRef.current?.scrollToOffset({ offset: index * averageItemLength, animated: true });
        },
        [],
    );

    const handleRowPress = useCallback(
        (restaurant: Restaurant) => navigation.navigate('RestaurantDetail', { restaurant, participants, travelMode }),
        [navigation, participants, travelMode],
    );

    const handleToggleSaved = useCallback(
        (id: string) => {
            hapticLight();
            toggleSaved(id);
        },
        [toggleSaved],
    );

    const handleBack = useCallback(() => navigation.goBack(), [navigation]);

    const renderItem = useCallback<ListRenderItem<Restaurant>>(
        ({ item, index }) => (
            <ResultRow
                restaurant={item}
                rank={index + 1}
                isSelected={item.id === selectedId}
                isSaved={savedIds.has(item.id)}
                onPress={handleRowPress}
                onToggleSaved={handleToggleSaved}
                onHeightChange={onRowHeightChange}
            />
        ),
        [selectedId, savedIds, handleRowPress, handleToggleSaved, onRowHeightChange],
    );

    return (
        <ErrorBoundary>
            <View testID="results-screen" style={styles.container} onLayout={pinned.onScreenLayout}>
                <ResultsMap
                    participants={participants}
                    restaurants={visibleRestaurants}
                    selectedId={selectedId}
                    onPinPress={handlePinPress}
                    searchCenter={searchCenter}
                    overlayInsets={mapInsets}
                />
                <View style={[styles.summaryBar, summaryBarPosition]}>
                    <ResultsSummaryBar
                        participantCount={participants.length}
                        travelMode={travelMode}
                        categories={categories}
                        onBack={handleBack}
                        onEdit={handleBack}
                    />
                </View>
                <BottomSheet
                    index={RESULTS_DEFAULT_SNAP_INDEX}
                    snapPoints={RESULTS_SNAP_POINTS}
                    enableDynamicSizing={false}
                    handleComponent={ResultsSheetHandle}
                    backgroundStyle={styles.sheetBackground}
                    style={styles.sheet}
                    onChange={pinned.onSheetChange}
                    // The default makes the whole sheet one accessibility element, hiding the rows.
                    accessible={false}
                >
                    <View testID="results-sheet-header" onLayout={pinned.onHeaderLayout}>
                        <Text style={styles.title} accessibilityRole="header">
                            {placesCountTitle(visibleRestaurants.length)}
                        </Text>
                        <SortChips
                            sortOption={sortOption}
                            onSortChange={handleSortChange}
                            activeFilterCount={activeFilterCount}
                            onOpenFilters={handleOpenFilters}
                        />
                        <View style={styles.divider} />
                    </View>
                    {pinnedRestaurant && (
                        <View testID="pinned-result">
                            <ResultRow
                                restaurant={pinnedRestaurant}
                                rank={pinnedIndex + 1}
                                isSelected
                                isSaved={savedIds.has(pinnedRestaurant.id)}
                                onPress={handleRowPress}
                                onToggleSaved={handleToggleSaved}
                                accessibilityLabelPrefix={RESULTS_COPY.SELECTED_PLACE}
                            />
                        </View>
                    )}
                    <BottomSheetFlatList
                        ref={listRef}
                        testID="results-list"
                        data={visibleRestaurants}
                        keyExtractor={keyExtractor}
                        renderItem={renderItem}
                        extraData={listExtraData}
                        onViewableItemsChanged={onViewableItemsChanged}
                        viewabilityConfig={VIEWABILITY_CONFIG}
                        onScrollBeginDrag={handleListDragStart}
                        onScrollEndDrag={pinned.onListScrollEnd}
                        onMomentumScrollEnd={pinned.onListScrollEnd}
                        onScrollToIndexFailed={handleScrollToIndexFailed}
                        windowSize={LIST_WINDOW_SIZE}
                        removeClippedSubviews
                        contentContainerStyle={listContentStyle}
                        ListEmptyComponent={NoFilterMatches}
                        ListFooterComponent={
                            hasMore ? (
                                <ShowMoreFooter isLoading={isLoadingMore} errorMessage={moreError} onPress={handleShowMore} />
                            ) : undefined
                        }
                    />
                </BottomSheet>
                <FilterModal
                    visible={isFilterModalVisible}
                    onClose={handleCloseFilters}
                    onApply={handleApplyFilters}
                    initialFilters={filters}
                />
            </View>
        </ErrorBoundary>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: COLORS.BACKGROUND,
    },
    summaryBar: {
        position: 'absolute',
        left: SUMMARY_BAR_SIDE,
        right: SUMMARY_BAR_SIDE,
    },
    sheet: {
        ...SHADOWS.SHEET,
    },
    sheetBackground: {
        backgroundColor: COLORS.SURFACE,
        borderTopLeftRadius: SHEET_RADIUS,
        borderTopRightRadius: SHEET_RADIUS,
    },
    title: {
        fontSize: TYPE_SCALE.HEADING,
        fontWeight: '700',
        color: COLORS.TEXT,
        paddingTop: SPACING.MEDIUM - SPACING.XS / 2,
        paddingHorizontal: SPACING.LARGE,
        paddingBottom: SPACING.LARGE - SPACING.SMALL,
    },
    divider: {
        height: StyleSheet.hairlineWidth,
        backgroundColor: COLORS.SKELETON,
    },
});
