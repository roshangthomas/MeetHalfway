import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
    Keyboard,
    KeyboardAvoidingView,
    LayoutAnimation,
    Platform,
    StyleSheet,
    useWindowDimensions,
    View,
    type LayoutChangeEvent,
} from 'react-native';
import type { BottomSheetModal } from '@gorhom/bottom-sheet';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { ErrorBoundary } from '../components/ErrorBoundary';
import { CategorySheet } from '../components/home/CategorySheet';
import { HomeMap } from '../components/home/HomeMap';
import { HomeSheet } from '../components/home/HomeSheet';
import { TravelModeSheet } from '../components/home/TravelModeSheet';
import { SearchProgressOverlay } from '../components/search/SearchProgressOverlay';
import { COLORS, INFO_MESSAGES } from '../constants';
import { useMeetingSearch } from '../hooks/useMeetingSearch';
import { useParticipants } from '../hooks/useParticipants';
import { useReduceMotion } from '../hooks/useReduceMotion';
import { useSearchPreferences } from '../hooks/useSearchPreferences';
import { useUserLocation } from '../hooks/useUserLocation';
import type { SearchProgress } from '../services/meetingSearch';
import type { RootStackParamList, TravelMode } from '../types';
import { hapticLight, hapticMedium, hapticSelection } from '../utils/haptics';
import { logger } from '../utils/logger';
import { participantLabel, searchSubtitle } from '../utils/searchCopy';
import { INITIAL_SEARCH_PROGRESS, searchProgressReducer } from '../utils/searchProgress';

type HomeScreenProps = NativeStackScreenProps<RootStackParamList, 'Home'>;

/** Adding or removing a person: a short ease-out instead of a jump. */
const ROW_ANIMATION = LayoutAnimation.create(180, LayoutAnimation.Types.easeOut, LayoutAnimation.Properties.opacity);

export const HomeScreen = ({ navigation, route }: HomeScreenProps) => {
    const participantsState = useParticipants();
    const { participants, add, remove, update, canAdd, isComplete } = participantsState;
    const location = useUserLocation();
    const { setUserLocation } = location;
    const { travelMode, setTravelMode, categories, setCategories } = useSearchPreferences();
    const { isSearching, search, cancel } = useMeetingSearch();
    const isReduceMotionEnabled = useReduceMotion();
    const { height: windowHeight } = useWindowDimensions();
    const [progress, setProgress] = useState(INITIAL_SEARCH_PROGRESS);
    const [bottomInset, setBottomInset] = useState(0);
    const travelSheetRef = useRef<BottomSheetModal>(null);
    const categorySheetRef = useRef<BottomSheetModal>(null);

    // A location chosen on ChangeLocation / LocationPermission wins over any later device fix.
    useEffect(() => {
        const { newLocation, newAddress } = route.params ?? {};
        if (newLocation && newAddress) {
            setUserLocation(newLocation, newAddress === INFO_MESSAGES.CURRENT_LOCATION ? null : newAddress);
            navigation.setParams({ newLocation: undefined, newAddress: undefined });
        }
    }, [route.params, navigation, setUserLocation]);

    useEffect(() => {
        if (location.status === 'denied') {
            navigation.reset({ index: 0, routes: [{ name: 'LocationPermission' }] });
        }
    }, [location.status, navigation]);

    const userAddressText = location.address ?? INFO_MESSAGES.CURRENT_LOCATION;

    const animateRows = useCallback(() => {
        if (!isReduceMotionEnabled) LayoutAnimation.configureNext(ROW_ANIMATION);
    }, [isReduceMotionEnabled]);

    const handleAddParticipant = useCallback(() => {
        if (!canAdd) return;
        hapticLight();
        animateRows();
        add();
    }, [canAdd, animateRows, add]);

    const handleRemoveParticipant = useCallback(
        (id: string) => {
            hapticLight();
            animateRows();
            remove(id);
        },
        [animateRows, remove],
    );

    const handleChangeLocation = useCallback(
        () =>
            navigation.navigate('ChangeLocation', {
                previousLocation: location.location,
                previousAddress: location.address ?? '',
            }),
        [navigation, location.location, location.address],
    );

    const handleEnterLocationManually = useCallback(
        () => navigation.navigate('ChangeLocation', { previousLocation: null, previousAddress: '' }),
        [navigation],
    );

    const openSheet = useCallback((sheet: React.RefObject<BottomSheetModal | null>) => {
        Keyboard.dismiss();
        hapticSelection();
        sheet.current?.present();
    }, []);
    const handleOpenTravelMode = useCallback(() => openSheet(travelSheetRef), [openSheet]);
    const handleOpenCategories = useCallback(() => openSheet(categorySheetRef), [openSheet]);

    const handleSelectTravelMode = useCallback(
        (mode: TravelMode) => {
            hapticSelection();
            setTravelMode(mode);
            travelSheetRef.current?.dismiss();
        },
        [setTravelMode],
    );

    const handleProgress = useCallback((event: SearchProgress) => {
        setProgress((previous) => searchProgressReducer(previous, event));
    }, []);

    const handleChromeLayout = useCallback(
        (event: LayoutChangeEvent) => setBottomInset(Math.max(0, windowHeight - event.nativeEvent.layout.y)),
        [windowHeight],
    );

    const runSearch = useCallback(async () => {
        const userLocation = location.location;
        if (!userLocation || !isComplete) return;
        hapticMedium();
        Keyboard.dismiss();
        setProgress(INITIAL_SEARCH_PROGRESS);
        const pendingSearch = search(
            {
                user: { location: userLocation, address: userAddressText },
                others: participants.map((participant, index) => ({
                    name: participantLabel(index + 1, participants.length + 1),
                    address: participant.address,
                    placeId: participant.placeId,
                    sessionToken: participant.sessionToken,
                })),
                travelMode,
                categories,
            },
            handleProgress,
        );
        // The search now owns these tokens (its place lookups end their sessions): never resend
        // them, whatever the outcome, including a cancel.
        participants.forEach((participant) => update(participant.id, { sessionToken: null }));
        const result = await pendingSearch;
        // null: cancelled or replaced by a newer search, so leave the screen alone.
        if (!result) return;
        if (result.kind === 'results') {
            navigation.navigate('Results', {
                restaurants: result.restaurants,
                participants: result.participants,
                searchCenter: result.searchCenter,
                travelMode,
                categories,
            });
        } else {
            navigation.navigate('NoResults', { errorMessage: result.message });
        }
    }, [location.location, isComplete, search, userAddressText, participants, travelMode, categories, handleProgress, update, navigation]);

    const handleFind = useCallback(() => {
        runSearch().catch((error: unknown) => logger.error('Meeting search failed to start:', error));
    }, [runSearch]);

    return (
        <ErrorBoundary>
            <View style={styles.container}>
                <View
                    style={StyleSheet.absoluteFill}
                    accessibilityElementsHidden={isSearching}
                    importantForAccessibility={isSearching ? 'no-hide-descendants' : 'auto'}
                >
                    <HomeMap userLocation={location.location} search={isSearching ? progress : null} bottomInset={bottomInset} />
                </View>
                {isSearching ? (
                    <SearchProgressOverlay
                        progress={progress}
                        subtitle={searchSubtitle(userAddressText, participants.map((p) => p.address), travelMode)}
                        onCancel={cancel}
                        onLayout={handleChromeLayout}
                    />
                ) : (
                    <KeyboardAvoidingView
                        style={StyleSheet.absoluteFill}
                        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
                        pointerEvents="box-none"
                    >
                        <HomeSheet
                            locationStatus={location.status}
                            userLocation={location.location}
                            userAddressText={userAddressText}
                            locationError={location.error}
                            showPrecisionBanner={location.permissionStatus === 'limited' && Platform.OS === 'android' && !location.address}
                            onRequestPreciseLocation={location.requestPreciseLocation}
                            onRetryLocation={location.retry}
                            onEnterLocationManually={handleEnterLocationManually}
                            onChangeLocation={handleChangeLocation}
                            participants={participantsState}
                            onAddParticipant={handleAddParticipant}
                            onRemoveParticipant={handleRemoveParticipant}
                            travelMode={travelMode}
                            categories={categories}
                            onOpenTravelMode={handleOpenTravelMode}
                            onOpenCategories={handleOpenCategories}
                            onFind={handleFind}
                            onLayout={handleChromeLayout}
                        />
                    </KeyboardAvoidingView>
                )}
                <TravelModeSheet ref={travelSheetRef} selectedMode={travelMode} onSelect={handleSelectTravelMode} />
                <CategorySheet ref={categorySheetRef} selected={categories} onChange={setCategories} />
            </View>
        </ErrorBoundary>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: COLORS.BACKGROUND,
    },
});
