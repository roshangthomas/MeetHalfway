import React, { useCallback, useEffect } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { COLORS, ERROR_MESSAGES, INFO_MESSAGES, LOCATION_COPY, SCREEN_SAFE_AREA_EDGES } from '../constants';
import { ErrorBoundary } from '../components/ErrorBoundary';
import { LoadingOverlay } from '../components/LoadingOverlay';
import { LocationErrorText, ManualLocationForm } from '../components/location';
import { LOCATION_ICON_SIZE } from '../components/location/locationLayout';
import { getCurrentLocation } from '../services/location';
import { areLocationServicesEnabled, useLocationPermission } from '../hooks/useLocationPermission';
import { useKeyboardVerticalOffset } from '../hooks/useKeyboardVerticalOffset';
import { useLocationRequest, type LocationRequestFailure } from '../hooks/useLocationRequest';
import { useScrollFieldIntoView } from '../hooks/useScrollFieldIntoView';
import type { Location, RootStackParamList } from '../types';
import { styles } from '../styles/LocationScreens.styles';

type ChangeLocationScreenProps = NativeStackScreenProps<RootStackParamList, 'ChangeLocation'>;

const CURRENT_LOCATION_FAILURE: LocationRequestFailure = {
    fallbackMessage: ERROR_MESSAGES.USER_LOCATION_UNAVAILABLE,
    logMessage: 'Failed to get user location:',
};

export const ChangeLocationScreen: React.FC<ChangeLocationScreenProps> = ({ navigation, route }) => {
    const { permissionStatus, setPermissionStatus, checkPermission, promptForPreciseLocation, openSettings } =
        useLocationPermission();
    const keyboardVerticalOffset = useKeyboardVerticalOffset();
    // Shared by the address lookup and the device fix: starting one, or leaving the screen,
    // makes the other's result stale.
    const request = useLocationRequest();
    const { run, setError } = request;
    const { scrollViewRef, fieldRef, scrollFieldIntoView } = useScrollFieldIntoView();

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

    // popTo returns to the existing Home, so its participants and settings are kept.
    const returnToHome = useCallback(
        (location: Location, address: string) => {
            navigation.popTo('Home', { newLocation: location, newAddress: address });
        },
        [navigation]
    );

    const handleUseCurrentLocation = useCallback(
        () =>
            run(async (isCurrent) => {
                const status = await checkPermission();
                if (!isCurrent()) return;

                if (status === 'denied') {
                    setPermissionStatus('denied');
                    setError(ERROR_MESSAGES.LOCATION_PERMISSION_DENIED);
                    return;
                }

                const location = await getCurrentLocation(status);
                if (!isCurrent()) return;
                setError(null);
                returnToHome(location, INFO_MESSAGES.CURRENT_LOCATION);
            }, CURRENT_LOCATION_FAILURE),
        [run, checkPermission, setPermissionStatus, setError, returnToHome]
    );

    const handlePreciseLocationPrompt = useCallback(() => {
        promptForPreciseLocation((location) => {
            if (!navigation.isFocused()) return;
            returnToHome(location, INFO_MESSAGES.CURRENT_LOCATION);
        });
    }, [promptForPreciseLocation, navigation, returnToHome]);

    const isDenied = permissionStatus === 'denied';

    const deniedNotice = isDenied ? (
        <View style={styles.deniedNotice}>
            <Text style={styles.deniedTitle} accessibilityRole="header">
                {LOCATION_COPY.ACCESS_REQUIRED_TITLE}
            </Text>
            <Text style={styles.deniedText}>{LOCATION_COPY.ACCESS_REQUIRED_BODY}</Text>
            <TouchableOpacity
                style={styles.settingsButton}
                onPress={openSettings}
                accessibilityRole="button"
                accessibilityLabel={LOCATION_COPY.OPEN_LOCATION_SETTINGS}
                accessibilityHint={LOCATION_COPY.OPEN_SETTINGS_HINT}
            >
                <Text style={styles.settingsButtonText}>{LOCATION_COPY.OPEN_LOCATION_SETTINGS}</Text>
            </TouchableOpacity>
            <Text style={styles.deniedText}>{LOCATION_COPY.MANUAL_ALTERNATIVE}</Text>
        </View>
    ) : null;

    return (
        <ErrorBoundary>
            <SafeAreaView edges={SCREEN_SAFE_AREA_EDGES} style={styles.container}>
                <LoadingOverlay visible={request.isLoading} />
                <KeyboardAvoidingView
                    behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
                    style={styles.flex}
                    keyboardVerticalOffset={keyboardVerticalOffset}
                >
                    <ScrollView
                        ref={scrollViewRef}
                        style={styles.flex}
                        keyboardShouldPersistTaps="handled"
                        contentContainerStyle={styles.scrollContent}
                    >
                        <View style={styles.content}>
                            {permissionStatus === 'limited' && Platform.OS === 'android' && (
                                <TouchableOpacity
                                    style={styles.preciseLocationBanner}
                                    onPress={handlePreciseLocationPrompt}
                                    accessibilityRole="button"
                                    accessibilityLabel={ERROR_MESSAGES.LOCATION_PRECISION_LIMITED}
                                    accessibilityHint={LOCATION_COPY.PRECISE_LOCATION_HINT}
                                >
                                    <Ionicons name="warning-outline" size={LOCATION_ICON_SIZE} color={COLORS.PRIMARY} />
                                    <Text style={styles.preciseLocationText}>
                                        {ERROR_MESSAGES.LOCATION_PRECISION_LIMITED}
                                    </Text>
                                    <Ionicons name="chevron-forward" size={LOCATION_ICON_SIZE} color={COLORS.PRIMARY} />
                                </TouchableOpacity>
                            )}

                            <ManualLocationForm
                                request={request}
                                initialAddress={route.params?.previousAddress ?? ''}
                                onResolved={returnToHome}
                                title={LOCATION_COPY.YOUR_LOCATION_LABEL}
                                submitLabel={LOCATION_COPY.SET_MY_LOCATION}
                                fieldRef={fieldRef}
                                onInputFocus={scrollFieldIntoView}
                                header={deniedNotice}
                            >
                                {!isDenied && (
                                    <TouchableOpacity
                                        style={styles.secondaryButton}
                                        onPress={handleUseCurrentLocation}
                                        accessibilityRole="button"
                                        accessibilityLabel={LOCATION_COPY.USE_CURRENT_LOCATION}
                                        accessibilityHint={LOCATION_COPY.USE_CURRENT_LOCATION_HINT}
                                    >
                                        <Text style={styles.secondaryButtonText}>{LOCATION_COPY.USE_CURRENT_LOCATION}</Text>
                                    </TouchableOpacity>
                                )}
                            </ManualLocationForm>

                            <LocationErrorText message={request.error} />
                        </View>
                    </ScrollView>
                </KeyboardAvoidingView>
            </SafeAreaView>
        </ErrorBoundary>
    );
};
