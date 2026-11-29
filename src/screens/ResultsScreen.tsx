import React, { useState, useEffect, useMemo } from 'react';
import { View, Text, TouchableOpacity, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { RestaurantList } from '../components/RestaurantList';
import { SortOption, RootStackParamList } from '../types';
import { styles } from '../styles/Results.styles';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { COLORS, SCREEN_SAFE_AREA_EDGES } from '../constants';
import { Ionicons, FontAwesome, AntDesign } from '@expo/vector-icons';
import { hapticSelection, logger, sortRestaurants, filterRestaurants } from '../utils';
import { FilterModal, FilterOptions } from '../components/FilterModal';
import { SortModal } from '../components/SortModal';
import { ErrorBoundary } from '../components/ErrorBoundary';
import * as Font from 'expo-font';

type ResultsScreenProps = NativeStackScreenProps<RootStackParamList, 'Results'>;

const DEFAULT_SORT: SortOption = 'recommended';

const SORT_OPTION_NAMES: Record<SortOption, string> = {
    recommended: 'Recommended',
    distance: 'Distance',
    rating: 'Rating',
    price: 'Price',
    travelTimeDiff: 'Travel Time',
};

export const ResultsScreen: React.FC<ResultsScreenProps> = ({ route, navigation }) => {
    const { restaurants, participants, travelMode } = route.params;
    const [sortOption, setSortOption] = useState<SortOption>(DEFAULT_SORT);
    const [isFilterModalVisible, setIsFilterModalVisible] = useState(false);
    const [isSortModalVisible, setIsSortModalVisible] = useState(false);
    const [filters, setFilters] = useState<FilterOptions>({
        minRating: 0,
        minReviews: 0,
        maxPrice: 4,
    });

    useEffect(() => {
        async function loadFonts() {
            await Font.loadAsync({
                ...FontAwesome.font,
                ...Ionicons.font,
                ...AntDesign.font
            });
        }
        loadFonts().catch(err => logger.warn('Font loading failed:', err));
    }, []);

    const sortedAndFilteredRestaurants = useMemo(
        () => sortRestaurants(filterRestaurants(restaurants, filters), sortOption),
        [restaurants, sortOption, filters]
    );

    const handleApplyFilters = (newFilters: FilterOptions) => {
        setFilters(newFilters);
        setIsFilterModalVisible(false);
    };

    const handleApplySort = (newSortOption: SortOption) => {
        setSortOption(newSortOption);
        setIsSortModalVisible(false);
    };

    const getActiveFilterCount = (): number => {
        let count = 0;
        if (filters.minRating > 0) count++;
        if (filters.minReviews > 0) count++;
        if (filters.maxPrice < 4) count++;
        return count;
    };

    const getSortOptionDisplayName = (): string => SORT_OPTION_NAMES[sortOption];
    const isCustomSort = sortOption !== DEFAULT_SORT;

    const activeFilterCount = getActiveFilterCount();
    const hasActiveFilters = activeFilterCount > 0;

    return (
        <ErrorBoundary>
        <SafeAreaView edges={SCREEN_SAFE_AREA_EDGES} style={styles.container}>
            <View style={styles.content}>
                <View style={styles.filterSortBar}>
                    <ScrollView
                        horizontal
                        showsHorizontalScrollIndicator={false}
                        contentContainerStyle={styles.pillScrollContent}
                    >
                        <TouchableOpacity
                            style={[
                                styles.pillChip,
                                hasActiveFilters && styles.pillChipActive,
                            ]}
                            onPress={() => setIsFilterModalVisible(true)}
                        >
                            <Ionicons
                                name="options-outline"
                                size={16}
                                color={hasActiveFilters ? COLORS.SURFACE : COLORS.TEXT}
                            />
                            <Text style={[
                                styles.pillChipText,
                                hasActiveFilters && styles.pillChipTextActive,
                            ]}>
                                Filters{hasActiveFilters ? ` (${activeFilterCount})` : ''}
                            </Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                            style={[
                                styles.pillChip,
                                isCustomSort && styles.pillChipActive,
                            ]}
                            onPress={() => setIsSortModalVisible(true)}
                        >
                            <FontAwesome
                                name="sort-amount-asc"
                                size={14}
                                color={isCustomSort ? COLORS.SURFACE : COLORS.TEXT}
                            />
                            <Text style={[
                                styles.pillChipText,
                                isCustomSort && styles.pillChipTextActive,
                            ]}>
                                {getSortOptionDisplayName()}
                            </Text>
                            <FontAwesome
                                name="chevron-down"
                                size={10}
                                color={isCustomSort ? COLORS.SURFACE : COLORS.TEXT_SECONDARY}
                            />
                        </TouchableOpacity>

                        <TouchableOpacity
                            style={[
                                styles.pillChip,
                                filters.minRating >= 4 && styles.pillChipActive,
                            ]}
                            onPress={() => {
                                hapticSelection();
                                setFilters(prev => ({
                                    ...prev,
                                    minRating: prev.minRating >= 4 ? 0 : 4,
                                }));
                            }}
                        >
                            <FontAwesome
                                name="star"
                                size={12}
                                color={filters.minRating >= 4 ? COLORS.SURFACE : COLORS.TEXT}
                            />
                            <Text style={[
                                styles.pillChipText,
                                filters.minRating >= 4 && styles.pillChipTextActive,
                            ]}>
                                4+
                            </Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                            style={[
                                styles.pillChip,
                                filters.maxPrice <= 2 && styles.pillChipActive,
                            ]}
                            onPress={() => {
                                hapticSelection();
                                setFilters(prev => ({
                                    ...prev,
                                    maxPrice: prev.maxPrice <= 2 ? 4 : 2,
                                }));
                            }}
                        >
                            <Text style={[
                                styles.pillChipText,
                                filters.maxPrice <= 2 && styles.pillChipTextActive,
                            ]}>
                                $$
                            </Text>
                        </TouchableOpacity>
                    </ScrollView>
                </View>

                <View style={styles.listContainer}>
                    {sortedAndFilteredRestaurants.length > 0 ? (
                        <RestaurantList
                            restaurants={sortedAndFilteredRestaurants}
                            participants={participants}
                            travelMode={travelMode}
                        />
                    ) : (
                        <View style={styles.noResultsContainer}>
                            <Text style={styles.noResultsText}>
                                No restaurants match your current filters. Try adjusting your filters to see more results.
                            </Text>
                        </View>
                    )}
                </View>
            </View>

            <FilterModal
                visible={isFilterModalVisible}
                onClose={() => setIsFilterModalVisible(false)}
                onApply={handleApplyFilters}
                initialFilters={filters}
            />

            <SortModal
                visible={isSortModalVisible}
                onClose={() => setIsSortModalVisible(false)}
                onApply={handleApplySort}
                currentSortOption={sortOption}
            />
        </SafeAreaView>
        </ErrorBoundary>
    );
};
