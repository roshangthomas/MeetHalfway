import React, { useCallback, useMemo } from 'react';
import { ActivityIndicator, ScrollView, Text, TouchableOpacity, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
    ACTION_LABELS,
    COLORS,
    DETAIL_COPY,
    ERROR_MESSAGES,
    INFO_MESSAGES,
    SCREEN_SAFE_AREA_EDGES,
    SEARCH_COPY,
    TYPE_SCALE,
} from '../constants';
import { getSpecificType, renderPriceLevelText, toUserMessage } from '../utils';
import { RatingDisplay } from '../components/RatingDisplay';
import { ImageCarousel } from '../components/ImageCarousel';
import { ErrorBoundary } from '../components/ErrorBoundary';
import { BusinessHours, DetailActionBar, DetailLinkRow, HERO_HEIGHT, TravelComparison } from '../components/detail';
import { useSavedPlaces } from '../hooks/useSavedPlaces';
import { useRestaurantActions } from '../hooks/useRestaurantActions';
import { usePlaceDetails, withPlaceDetails } from '../hooks/usePlaceDetails';
import { useScreenReaderAnnouncement } from '../hooks/useScreenReaderAnnouncement';
import type { RootStackParamList } from '../types';
import { styles } from '../styles/RestaurantDetail.styles';

type RestaurantDetailScreenProps = NativeStackScreenProps<RootStackParamList, 'RestaurantDetail'>;

export const RestaurantDetailScreen: React.FC<RestaurantDetailScreenProps> = ({ route }) => {
    const { restaurant, participants, travelMode = 'driving' } = route.params;
    const { width: screenWidth } = useWindowDimensions();
    const { savedIds, toggleSaved } = useSavedPlaces();
    const { data: details, error, isError, isFetching, refetch } = usePlaceDetails(restaurant.id);

    const place = useMemo(() => withPlaceDetails(restaurant, details), [restaurant, details]);
    // Also covers a Retry after a failure, which keeps the error until the new attempt ends.
    const isLoadingDetails = !details && (!isError || isFetching);
    const detailsError =
        !details && isError && !isFetching ? toUserMessage(error, ERROR_MESSAGES.PLACE_DETAILS_FAILED) : null;
    useScreenReaderAnnouncement(detailsError);

    const { openAddress, callRestaurant, shareLocation, openDirections } = useRestaurantActions({
        restaurant,
        phoneNumber: place.phoneNumber,
        userLocation: participants[0]?.location,
        travelMode,
    });

    const handleToggleSave = useCallback(() => toggleSaved(restaurant.id), [toggleSaved, restaurant.id]);
    const handleRetry = useCallback(() => {
        refetch();
    }, [refetch]);

    const priceText = renderPriceLevelText(place.priceLevel);
    const specificType = getSpecificType(place.types);
    const { isOpenNow, phoneNumber, address } = place;
    const hasHours = (place.openingHours?.weekdayDescriptions.length ?? 0) > 0;

    return (
        <ErrorBoundary>
            <SafeAreaView edges={SCREEN_SAFE_AREA_EDGES} style={styles.container}>
                <ScrollView style={styles.scrollView} contentContainerStyle={styles.scrollContent}>
                    <ImageCarousel
                        key={place.id}
                        photoUrls={place.photoUrls}
                        height={HERO_HEIGHT}
                        width={screenWidth}
                        isSaved={savedIds.has(restaurant.id)}
                        onToggleSave={handleToggleSave}
                    />

                    <View style={styles.content}>
                        <View style={styles.nameRow}>
                            <Text style={styles.name} numberOfLines={2} accessibilityRole="header">
                                {place.name}
                            </Text>
                            {!isLoadingDetails && isOpenNow !== null && (
                                <View
                                    style={[styles.statusBadge, isOpenNow ? styles.openBadge : styles.closedBadge]}
                                    accessible
                                    accessibilityLabel={isOpenNow ? DETAIL_COPY.A11Y_OPEN : DETAIL_COPY.A11Y_CLOSED}
                                >
                                    <Text style={[styles.statusText, isOpenNow ? styles.openText : styles.closedText]}>
                                        {isOpenNow ? DETAIL_COPY.OPEN : DETAIL_COPY.CLOSED}
                                    </Text>
                                </View>
                            )}
                        </View>

                        <View style={styles.infoLine}>
                            <RatingDisplay
                                rating={place.rating ?? undefined}
                                totalRatings={place.totalRatings ?? undefined}
                                size={TYPE_SCALE.BODY}
                            />
                            {priceText ? (
                                <Text style={styles.infoText}>{`${SEARCH_COPY.DETAIL_SEPARATOR}${priceText}`}</Text>
                            ) : null}
                            {specificType ? (
                                <Text style={styles.infoText}>{`${SEARCH_COPY.DETAIL_SEPARATOR}${specificType}`}</Text>
                            ) : null}
                        </View>

                        {place.editorialSummary ? (
                            <Text style={styles.editorialSummary}>{place.editorialSummary}</Text>
                        ) : null}

                        <View style={styles.divider} />

                        {place.travel.length > 0 && (
                            <>
                                <TravelComparison
                                    travel={place.travel}
                                    participants={participants}
                                    travelMode={travelMode}
                                    maxTimeDifference={place.maxTimeDifference}
                                />
                                <View style={styles.divider} />
                            </>
                        )}

                        {address ? (
                            <>
                                <DetailLinkRow
                                    icon="map-marker"
                                    text={address}
                                    onPress={openAddress}
                                    accessibilityLabel={DETAIL_COPY.a11yAddress(address)}
                                    accessibilityHint={DETAIL_COPY.ADDRESS_HINT}
                                />
                                <View style={styles.divider} />
                            </>
                        ) : null}

                        {isLoadingDetails ? (
                            <View style={styles.statusContainer}>
                                <ActivityIndicator size="small" color={COLORS.PRIMARY} />
                                <Text style={styles.loadingText}>{INFO_MESSAGES.LOADING_DETAILS}</Text>
                            </View>
                        ) : detailsError ? (
                            <View style={styles.statusContainer}>
                                <Text style={styles.errorText} accessibilityRole="alert" accessibilityLiveRegion="polite">
                                    {detailsError}
                                </Text>
                                <TouchableOpacity
                                    style={styles.retryButton}
                                    onPress={handleRetry}
                                    accessibilityRole="button"
                                    accessibilityLabel={ACTION_LABELS.TRY_AGAIN}
                                    accessibilityHint={DETAIL_COPY.RETRY_DETAILS_HINT}
                                >
                                    <Text style={styles.retryButtonText}>{ACTION_LABELS.TRY_AGAIN}</Text>
                                </TouchableOpacity>
                            </View>
                        ) : (
                            <>
                                <BusinessHours
                                    openingHours={place.openingHours}
                                    utcOffsetMinutes={place.utcOffsetMinutes}
                                />
                                {phoneNumber ? (
                                    <>
                                        {hasHours ? <View style={styles.divider} /> : null}
                                        <DetailLinkRow
                                            icon="phone"
                                            text={phoneNumber}
                                            onPress={callRestaurant}
                                            accessibilityLabel={DETAIL_COPY.a11yPhone(phoneNumber)}
                                            variant="link"
                                        />
                                    </>
                                ) : null}
                            </>
                        )}
                    </View>
                </ScrollView>

                <DetailActionBar
                    placeName={place.name}
                    onDirections={openDirections}
                    onShare={shareLocation}
                    onCall={phoneNumber ? callRestaurant : undefined}
                />
            </SafeAreaView>
        </ErrorBoundary>
    );
};
