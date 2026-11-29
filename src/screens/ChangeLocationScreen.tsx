import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
    View,
    Text,
    TouchableOpacity,
    ScrollView,
    Platform,
    KeyboardAvoidingView,
} from 'react-native';
import type { ScrollViewInstance, ViewInstance } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LocationInput } from '../components/LocationInput';
import { ErrorBoundary } from '../components/ErrorBoundary';
import { LoadingOverlay } from '../components/LoadingOverlay';
import {
    getCurrentLocation,
} from '../services/location';
import { RootStackParamList } from '../types';
import { styles } from '../styles/App.styles';
import { ERROR_MESSAGES, INFO_MESSAGES, COLORS, SCREEN_SAFE_AREA_EDGES } from '../constants';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { areLocationServicesEnabled, useLocationPermission } from '../hooks/useLocationPermission';
import { useKeyboardVerticalOffset } from '../hooks/useKeyboardVerticalOffset';
import { logger, toUserMessage } from '../utils';
import { resolveLocation } from '../services/geocoding';

type ChangeLocationScreenProps = NativeStackScreenProps<RootStackParamList, 'ChangeLocation'>;

export const ChangeLocationScreen: React.FC<ChangeLocationScreenProps> = ({ navigation, route }) => {
    const [userAddress, setUserAddress] = useState(route.params?.previousAddress ?? '');
    const [userPlaceId, setUserPlaceId] = useState<string | null>(null);
    const [userSessionToken, setUserSessionToken] = useState<string | null>(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const {
        permissionStatus,
        setPermissionStatus,
        checkPermission,
        promptForPreciseLocation,
        openSettings,
    } = useLocationPermission();

    const keyboardVerticalOffset = useKeyboardVerticalOffset();
    const scrollViewRef = useRef<ScrollViewInstance>(null);
    const locationInputRef = useRef<ViewInstance>(null);
    // Bumped when the screen loses focus, so lookups that finish afterwards are dropped.
    const requestIdRef = useRef(0);

    useFocusEffect(useCallback(() => () => {
        requestIdRef.current += 1;
    }, []));

    useEffect(() => {
        if (route.params?.permissionDenied) {
            setPermissionStatus('denied');
        }
    }, [route.params?.permissionDenied, setPermissionStatus]);

    useEffect(() => {
        const checkLocationServices = async () => {
            const enabled = await areLocationServicesEnabled();
            if (!enabled) {
                setPermissionStatus('denied');
            }
        };

        checkLocationServices();
    }, [setPermissionStatus]);

    const handleLocationFocus = () => {
        setTimeout(() => {
            if (locationInputRef.current && scrollViewRef.current) {
                locationInputRef.current.measureInWindow((x, y, width, height) => {
                    const yOffset = y + 150;
                    scrollViewRef.current?.scrollTo({ y: yOffset, animated: true });
                });
            }
        }, 300);
    };

    const getUserLocation = async () => {
        requestIdRef.current += 1;
        const requestId = requestIdRef.current;
        setLoading(true);
        try {
            const status = await checkPermission();
            if (requestId !== requestIdRef.current) return;

            if (status === 'denied') {
                setPermissionStatus('denied');
                setError(ERROR_MESSAGES.LOCATION_PERMISSION_DENIED);
                return;
            }

            const location = await getCurrentLocation(status);
            if (requestId !== requestIdRef.current) return;
            setError(null);

            navigation.popTo('Home', {
                newLocation: location,
                newAddress: INFO_MESSAGES.CURRENT_LOCATION,
            });

        } catch (err) {
            if (requestId !== requestIdRef.current) return;
            logger.error('Failed to get user location:', err);
            setError(toUserMessage(err, ERROR_MESSAGES.USER_LOCATION_UNAVAILABLE));
        } finally {
            setLoading(false);
        }
    };

    const handleUserAddressSubmit = async () => {
        if (!userAddress.trim()) {
            setError(ERROR_MESSAGES.ENTER_YOUR_LOCATION);
            return;
        }

        requestIdRef.current += 1;
        const requestId = requestIdRef.current;
        setLoading(true);
        setError(null);

        try {
            const geocodedLocation = await resolveLocation(userAddress, userPlaceId, userSessionToken);
            setUserSessionToken(null); // the lookup ended this autocomplete session
            if (requestId !== requestIdRef.current) return;

            navigation.popTo('Home', {
                newLocation: geocodedLocation,
                newAddress: userAddress
            });

        } catch (err) {
            if (requestId !== requestIdRef.current) return;
            logger.error('Failed to geocode user address:', err);
            setError(toUserMessage(err, ERROR_MESSAGES.GEOCODING_FAILED));
        } finally {
            setLoading(false);
        }
    };

    const handlePreciseLocationPrompt = () => {
        promptForPreciseLocation((location) => {
            if (!navigation.isFocused()) return;
            navigation.popTo('Home', {
                newLocation: location,
                newAddress: INFO_MESSAGES.CURRENT_LOCATION,
            });
        });
    };

    return (
        <ErrorBoundary>
            <SafeAreaView edges={SCREEN_SAFE_AREA_EDGES} style={styles.container}>
                <LoadingOverlay visible={loading} />
                <KeyboardAvoidingView
                    behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
                    style={styles.keyboardAvoidingContainer}
                    keyboardVerticalOffset={keyboardVerticalOffset}
                >
                    <ScrollView
                        ref={scrollViewRef}
                        style={styles.scrollView}
                        keyboardShouldPersistTaps="handled"
                        contentContainerStyle={styles.scrollViewContent}
                    >
                        <View style={styles.content}>
                            {permissionStatus === 'limited' && Platform.OS === 'android' && (
                                <TouchableOpacity
                                    style={styles.warningBanner}
                                    onPress={handlePreciseLocationPrompt}
                                >
                                    <Ionicons name="warning-outline" size={18} color={COLORS.PRIMARY} />
                                    <Text style={styles.warningText}>
                                        {ERROR_MESSAGES.LOCATION_PRECISION_LIMITED}
                                    </Text>
                                    <Ionicons name="chevron-forward" size={16} color={COLORS.PRIMARY} />
                                </TouchableOpacity>
                            )}

                            <View style={styles.inputContainer}>
                                {permissionStatus === 'denied' && (
                                    <View style={styles.permissionMessageContainer}>
                                        <Text style={styles.permissionTitle}>Location Access Required</Text>
                                        <Text style={styles.permissionText}>
                                            To use your current location, please enable location permissions for this app.
                                        </Text>
                                        <TouchableOpacity
                                            style={[styles.button, styles.warningButton]}
                                            onPress={openSettings}
                                        >
                                            <Text style={styles.buttonText}>
                                                Open Location Settings
                                            </Text>
                                        </TouchableOpacity>
                                        <Text style={styles.permissionText}>
                                            Alternatively, you can manually enter your location below.
                                        </Text>
                                    </View>
                                )}

                                <Text style={styles.label}>Your Location:</Text>
                                <View ref={locationInputRef}>
                                    <LocationInput
                                        value={userAddress}
                                        onChangeText={(text) => {
                                            setUserAddress(text);
                                            setUserPlaceId(null);
                                        }}
                                        onPlaceSelected={(placeId, description, sessionToken) => {
                                            setUserPlaceId(placeId);
                                            setUserSessionToken(sessionToken);
                                            setUserAddress(description);
                                        }}
                                        placeholder="Enter your location..."
                                        onInputFocus={handleLocationFocus}
                                    />
                                </View>
                                <TouchableOpacity
                                    style={[
                                        styles.button,
                                        (!userAddress || loading) && styles.buttonDisabled
                                    ]}
                                    onPress={handleUserAddressSubmit}
                                    disabled={loading || !userAddress}
                                >
                                    <Text style={styles.buttonText}>
                                        Set My Location
                                    </Text>
                                </TouchableOpacity>

                                {permissionStatus !== 'denied' && (
                                    <TouchableOpacity
                                        style={[styles.button, styles.secondaryButton]}
                                        onPress={getUserLocation}
                                    >
                                        <Text style={styles.secondaryButtonText}>
                                            Use My Current Location
                                        </Text>
                                    </TouchableOpacity>
                                )}
                            </View>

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

