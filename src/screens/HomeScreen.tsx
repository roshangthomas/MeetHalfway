import React, { useState, useEffect, useRef } from 'react';
import {
    View,
    Text,
    TouchableOpacity,
    ScrollView,
    Platform,
    KeyboardAvoidingView,
    ActivityIndicator,
    LayoutAnimation,
    UIManager,
} from 'react-native';
import type { ScrollViewInstance } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LocationInput } from '../components/LocationInput';
import { TravelModePicker } from '../components/TravelModePicker';
import { ErrorBoundary } from '../components/ErrorBoundary';
import { useMeetingSearch } from '../hooks/useMeetingSearch';
import { TravelMode, PlaceCategory, RootStackParamList } from '../types';
import { styles } from '../styles/App.styles';
import { ERROR_MESSAGES, PARTICIPANT_COLORS, SCREEN_SAFE_AREA_EDGES, COLORS, INFO_MESSAGES, ACTION_LABELS, ACCESSIBILITY_HINTS } from '../constants';
import { CategoryPicker } from '../components/CategoryPicker';
import { LoadingOverlay } from '../components/LoadingOverlay';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Ionicons } from '@expo/vector-icons';
import { useUserLocation } from '../hooks/useUserLocation';
import { useParticipants } from '../hooks/useParticipants';
import { formatAddressForDisplay, logger, hapticMedium, hapticLight } from '../utils';
import AsyncStorage from '@react-native-async-storage/async-storage';
import StaticMapPreview from '../components/StaticMapPreview';

type HomeScreenProps = NativeStackScreenProps<RootStackParamList, 'Home'>;

const STORAGE_KEYS = {
    TRAVEL_MODE: '@meethalfway/travelMode',
    CATEGORIES: '@meethalfway/categories',
} as const;

if (Platform.OS === 'android') {
    UIManager.setLayoutAnimationEnabledExperimental?.(true);
}

export const HomeScreen: React.FC<HomeScreenProps> = ({ navigation, route }) => {
    const {
        participants,
        add: addParticipantEntry,
        remove: removeParticipantEntry,
        update: updateParticipant,
        canAdd: canAddParticipant,
        isComplete: allParticipantsHaveAddress,
    } = useParticipants();
    const {
        status: locationStatus,
        location: userLocation,
        address: userAddress,
        error: locationError,
        permissionStatus,
        retry: retryLocation,
        setUserLocation,
        requestPreciseLocation,
    } = useUserLocation();
    const { isSearching: loading, search: runMeetingSearch, cancel: cancelSearch } = useMeetingSearch();
    const [error, setError] = useState<string | null>(null);
    const [travelMode, setTravelMode] = useState<TravelMode>('driving');
    const [selectedCategories, setSelectedCategories] = useState<PlaceCategory[]>(['restaurant']);

    const scrollViewRef = useRef<ScrollViewInstance>(null);
    const preferencesLoaded = useRef(false);

    // Load saved preferences on mount
    useEffect(() => {
        const loadPreferences = async () => {
            try {
                const [savedMode, savedCategories] = await Promise.all([
                    AsyncStorage.getItem(STORAGE_KEYS.TRAVEL_MODE),
                    AsyncStorage.getItem(STORAGE_KEYS.CATEGORIES),
                ]);
                const validTravelModes: TravelMode[] = ['driving', 'walking', 'transit', 'bicycling'];
                if (savedMode && validTravelModes.includes(savedMode as TravelMode)) {
                    setTravelMode(savedMode as TravelMode);
                }
                if (savedCategories) {
                    const parsed = JSON.parse(savedCategories) as PlaceCategory[];
                    if (Array.isArray(parsed) && parsed.length > 0) {
                        setSelectedCategories(parsed);
                    }
                }
            } catch (err) {
                logger.warn('Failed to load saved preferences:', err);
            } finally {
                preferencesLoaded.current = true;
            }
        };
        loadPreferences();
    }, []);

    // Persist travel mode when it changes
    useEffect(() => {
        if (!preferencesLoaded.current) return;
        AsyncStorage.setItem(STORAGE_KEYS.TRAVEL_MODE, travelMode).catch((err) => {
            logger.warn('Failed to save travel mode:', err);
        });
    }, [travelMode]);

    // Persist categories when they change
    useEffect(() => {
        if (!preferencesLoaded.current) return;
        AsyncStorage.setItem(STORAGE_KEYS.CATEGORIES, JSON.stringify(selectedCategories)).catch((err) => {
            logger.warn('Failed to save categories:', err);
        });
    }, [selectedCategories]);

    // A location chosen on ChangeLocation / LocationPermission wins over any later device fix.
    useEffect(() => {
        const { newLocation, newAddress } = route.params ?? {};
        if (newLocation && newAddress) {
            setUserLocation(newLocation, newAddress === INFO_MESSAGES.CURRENT_LOCATION ? null : newAddress);
            navigation.setParams({ newLocation: undefined, newAddress: undefined });
        }
    }, [route.params, navigation, setUserLocation]);

    useEffect(() => {
        if (locationStatus === 'denied') {
            navigation.reset({ index: 0, routes: [{ name: 'LocationPermission' }] });
        }
    }, [locationStatus, navigation]);

    const handleEnterLocationManually = () => {
        navigation.navigate('ChangeLocation', { previousLocation: null, previousAddress: '' });
    };

    const handleChangeLocation = () => {
        navigation.navigate('ChangeLocation', {
            previousLocation: userLocation,
            previousAddress: userAddress || ''
        });
    };

    const addParticipant = () => {
        if (!canAddParticipant) return;
        hapticLight();
        LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
        addParticipantEntry();
    };

    const removeParticipant = (id: string) => {
        hapticLight();
        LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
        removeParticipantEntry(id);
    };

    const handleSearch = async () => {
        hapticMedium();
        if (!userLocation) {
            setError(ERROR_MESSAGES.USER_LOCATION_UNAVAILABLE);
            return;
        }
        if (participants.some(p => !p.address.trim())) {
            setError(ERROR_MESSAGES.PARTNER_LOCATION_INVALID);
            return;
        }

        setError(null);
        const pendingSearch = runMeetingSearch({
            user: { location: userLocation, address: userAddress || INFO_MESSAGES.CURRENT_LOCATION },
            others: participants.map((p, i) => ({
                name: participants.length === 1 ? 'Them' : `Them ${i + 1}`,
                address: p.address,
                placeId: p.placeId,
                sessionToken: p.sessionToken,
            })),
            travelMode,
            categories: selectedCategories,
        });
        // The search now owns these tokens (its place lookups end their sessions): never resend
        // them, whatever the outcome, including a cancel.
        participants.forEach(p => updateParticipant(p.id, { sessionToken: null }));
        const result = await pendingSearch;
        // null: cancelled or replaced by a newer search, so leave the screen alone.
        if (!result) {
            return;
        }

        if (result.kind === 'results') {
            navigation.navigate('Results', {
                restaurants: result.restaurants,
                participants: result.participants,
                searchCenter: result.searchCenter,
                travelMode,
            });
        } else if (result.kind === 'empty') {
            navigation.navigate('NoResults', { errorMessage: result.message });
        } else {
            setError(result.message);
        }
    };

    return (
        <ErrorBoundary>
            <SafeAreaView edges={SCREEN_SAFE_AREA_EDGES} style={styles.container}>
                <LoadingOverlay
                    visible={loading}
                    onTimeout={cancelSearch}
                />
                <KeyboardAvoidingView
                    behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
                    style={styles.keyboardAvoidingContainer}
                    keyboardVerticalOffset={Platform.OS === 'ios' ? 64 : 0}
                >
                    <ScrollView
                        ref={scrollViewRef}
                        style={styles.scrollView}
                        keyboardShouldPersistTaps="handled"
                        contentContainerStyle={styles.scrollViewContent}
                    >
                        {locationStatus === 'loading' && !userLocation ? (
                            <View style={styles.mapLoadingContainer}>
                                <ActivityIndicator size="small" color={COLORS.PRIMARY} />
                            </View>
                        ) : userLocation ? (
                            <StaticMapPreview location={userLocation} />
                        ) : null}

                        <View style={styles.content}>
                            {permissionStatus === 'limited' && Platform.OS === 'android' && !userAddress && (
                                <TouchableOpacity
                                    style={styles.warningBanner}
                                    onPress={requestPreciseLocation}
                                >
                                    <Ionicons name="warning-outline" size={18} color={COLORS.PRIMARY} />
                                    <Text style={styles.warningText}>
                                        {ERROR_MESSAGES.LOCATION_PRECISION_LIMITED}
                                    </Text>
                                    <Ionicons name="chevron-forward" size={16} color={COLORS.PRIMARY} />
                                </TouchableOpacity>
                            )}

                            <View style={styles.routeCard}>
                                {locationStatus === 'loading' && !userLocation && (
                                    <View style={styles.routeCardLoading}>
                                        <View style={styles.routeRow}>
                                            <View style={styles.routeDotContainer}>
                                                <View style={[styles.routeDot, styles.routeDotOrigin]} />
                                            </View>
                                            <View style={styles.routeInputArea}>
                                                <ActivityIndicator size="small" color={COLORS.PRIMARY} />
                                                <Text style={styles.routeLoadingText}>{INFO_MESSAGES.DETECTING_LOCATION}</Text>
                                            </View>
                                        </View>
                                        <View style={styles.routeConnector}>
                                            <View style={styles.routeDotSmall} />
                                            <View style={styles.routeDotSmall} />
                                            <View style={styles.routeDotSmall} />
                                        </View>
                                        <View style={styles.routeRow}>
                                            <View style={styles.routeDotContainer}>
                                                <View style={[styles.routeDot, styles.routeDotDestination]} />
                                            </View>
                                            <View style={[styles.routeInputPlaceholder, { backgroundColor: COLORS.GRAY_LIGHT }]} />
                                        </View>
                                    </View>
                                )}

                                {locationStatus === 'unavailable' && !userLocation && (
                                    <View>
                                        <Text style={styles.error}>{locationError}</Text>
                                        <TouchableOpacity
                                            style={styles.button}
                                            onPress={retryLocation}
                                            accessibilityRole="button"
                                            accessibilityLabel={ACTION_LABELS.TRY_AGAIN}
                                            accessibilityHint={ACCESSIBILITY_HINTS.RETRY_LOCATION}
                                        >
                                            <Text style={styles.buttonText}>{ACTION_LABELS.TRY_AGAIN}</Text>
                                        </TouchableOpacity>
                                        <TouchableOpacity
                                            style={[styles.button, styles.secondaryButton]}
                                            onPress={handleEnterLocationManually}
                                            accessibilityRole="button"
                                            accessibilityLabel={ACTION_LABELS.ENTER_LOCATION_MANUALLY}
                                            accessibilityHint={ACCESSIBILITY_HINTS.ENTER_LOCATION_MANUALLY}
                                        >
                                            <Text style={styles.secondaryButtonText}>{ACTION_LABELS.ENTER_LOCATION_MANUALLY}</Text>
                                        </TouchableOpacity>
                                    </View>
                                )}

                                {userLocation && (
                                    <>
                                        <View style={styles.routeRow}>
                                            <View style={styles.routeDotContainer}>
                                                <View style={[styles.routeDot, { backgroundColor: PARTICIPANT_COLORS[0] }]} />
                                            </View>
                                            <TouchableOpacity
                                                style={styles.routeLocationRow}
                                                onPress={handleChangeLocation}
                                                activeOpacity={0.7}
                                                accessibilityLabel="Your location"
                                                accessibilityRole="button"
                                                accessibilityHint="Tap to change your starting location"
                                            >
                                                <Text style={styles.routeLocationText} numberOfLines={1} ellipsizeMode="tail">
                                                    {formatAddressForDisplay(userAddress || INFO_MESSAGES.CURRENT_LOCATION)}
                                                </Text>
                                                <Text style={styles.routeChangeText}>Change</Text>
                                            </TouchableOpacity>
                                        </View>

                                        {participants.map((participant, index) => (
                                            <React.Fragment key={participant.id}>
                                                <View style={styles.routeConnector}>
                                                    <View style={styles.routeDotSmall} />
                                                    <View style={styles.routeDotSmall} />
                                                    <View style={styles.routeDotSmall} />
                                                </View>

                                                <View style={styles.routeRow}>
                                                    <View style={styles.routeDotContainer}>
                                                        <View style={[styles.routeDot, { backgroundColor: PARTICIPANT_COLORS[index + 1] || PARTICIPANT_COLORS[PARTICIPANT_COLORS.length - 1] }]} />
                                                    </View>
                                                    <View style={styles.participantInputGroup}>
                                                        <View style={styles.participantLocationInput}>
                                                            <LocationInput
                                                                value={participant.address}
                                                                onChangeText={(text) => {
                                                                    updateParticipant(participant.id, { address: text, placeId: null, sessionToken: null });
                                                                }}
                                                                onPlaceSelected={(placeId, description, sessionToken) => {
                                                                    updateParticipant(participant.id, { placeId, address: description, sessionToken });
                                                                }}
                                                                placeholder="Enter location..."
                                                                userLocation={userLocation}
                                                            />
                                                        </View>
                                                        {participants.length > 1 && (
                                                            <TouchableOpacity
                                                                style={styles.removeParticipantButton}
                                                                onPress={() => removeParticipant(participant.id)}
                                                                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                                                                accessibilityLabel={`Remove participant ${index + 1}`}
                                                                accessibilityRole="button"
                                                                accessibilityHint="Removes this participant from the search"
                                                            >
                                                                <Ionicons name="close-circle" size={22} color={COLORS.GRAY} />
                                                            </TouchableOpacity>
                                                        )}
                                                    </View>
                                                </View>
                                            </React.Fragment>
                                        ))}

                                        {canAddParticipant && (
                                            <TouchableOpacity
                                                style={styles.addParticipantButton}
                                                onPress={addParticipant}
                                                activeOpacity={0.7}
                                                accessibilityLabel="Add person"
                                                accessibilityRole="button"
                                                accessibilityHint="Adds another participant to the search"
                                            >
                                                <Ionicons name="add-circle-outline" size={20} color={COLORS.PRIMARY} />
                                                <Text style={styles.addParticipantText}>Add person</Text>
                                            </TouchableOpacity>
                                        )}
                                    </>
                                )}
                            </View>

                            {userLocation && (
                                <View style={styles.preferencesSection}>
                                    <TravelModePicker
                                        selectedMode={travelMode}
                                        onModeChange={setTravelMode}
                                    />

                                    <CategoryPicker
                                        selectedCategories={selectedCategories}
                                        onCategoriesChange={setSelectedCategories}
                                    />
                                </View>
                            )}

                            {userLocation && (
                                <View style={styles.findButtonContainer}>
                                    <TouchableOpacity
                                        style={[
                                            styles.findButton,
                                            (!allParticipantsHaveAddress || loading) && styles.buttonDisabled
                                        ]}
                                        onPress={handleSearch}
                                        disabled={loading || !allParticipantsHaveAddress}
                                        accessibilityLabel="Find meeting places"
                                        accessibilityHint="Searches for places between all participants"
                                        accessibilityRole="button"
                                    >
                                        <Text style={styles.findButtonText}>
                                            Meet Halfway
                                        </Text>
                                    </TouchableOpacity>
                                </View>
                            )}

                            {error && (
                                <Text style={styles.error}>
                                    {error}
                                </Text>
                            )}
                        </View>
                    </ScrollView>
                </KeyboardAvoidingView>
            </SafeAreaView>
        </ErrorBoundary>
    );
};
