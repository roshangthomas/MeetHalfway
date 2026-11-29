import React, { useCallback, useEffect, useState } from 'react';
import { AppState, KeyboardAvoidingView, Platform, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { ACTION_LABELS, COLORS, LOCATION_COPY, SCREEN_SAFE_AREA_EDGES } from '../constants';
import { ErrorBoundary } from '../components/ErrorBoundary';
import { LoadingOverlay } from '../components/LoadingOverlay';
import { LocationErrorText, ManualLocationForm, PermissionStepCard } from '../components/location';
import { LOCATION_HEADER_ICON_SIZE } from '../components/location/locationLayout';
import { useLocationPermission } from '../hooks/useLocationPermission';
import { useKeyboardVerticalOffset } from '../hooks/useKeyboardVerticalOffset';
import { useLocationRequest } from '../hooks/useLocationRequest';
import { useScrollFieldIntoView } from '../hooks/useScrollFieldIntoView';
import type { Location, RootStackParamList } from '../types';
import { styles } from '../styles/LocationScreens.styles';

type LocationPermissionScreenProps = NativeStackScreenProps<RootStackParamList, 'LocationPermission'>;

type PermissionStep = 1 | 2;

export function LocationPermissionScreen({ navigation }: LocationPermissionScreenProps) {
    const [settingsOpened, setSettingsOpened] = useState(false);
    const [currentStep, setCurrentStep] = useState<PermissionStep>(1);
    const { openSettings } = useLocationPermission();
    const keyboardVerticalOffset = useKeyboardVerticalOffset();
    const request = useLocationRequest();
    const { scrollViewRef, fieldRef, scrollFieldIntoView } = useScrollFieldIntoView();

    // Back from the Settings app: offer to apply the new setting.
    useEffect(() => {
        if (!settingsOpened) {
            return;
        }
        const subscription = AppState.addEventListener('change', (nextAppState) => {
            if (nextAppState === 'active') {
                setCurrentStep(2);
            }
        });
        return () => subscription.remove();
    }, [settingsOpened]);

    // Device Location Services settings when they are off, otherwise this app's permission settings.
    const openLocationSettings = useCallback(() => {
        openSettings();
        setSettingsOpened(true);
    }, [openSettings]);

    const goToApplyStep = useCallback(() => setCurrentStep(2), []);
    const goToEnableStep = useCallback(() => setCurrentStep(1), []);

    const refreshApp = useCallback(() => {
        navigation.reset({ index: 0, routes: [{ name: 'Home' }] });
    }, [navigation]);

    const handleResolved = useCallback(
        (location: Location, address: string) => {
            navigation.reset({
                index: 0,
                routes: [{ name: 'Home', params: { newLocation: location, newAddress: address } }],
            });
        },
        [navigation]
    );

    return (
        <ErrorBoundary>
            <SafeAreaView edges={SCREEN_SAFE_AREA_EDGES} style={styles.container}>
                <LoadingOverlay visible={request.isLoading} />
                <KeyboardAvoidingView
                    style={styles.flex}
                    behavior={Platform.OS === 'ios' ? 'padding' : undefined}
                    keyboardVerticalOffset={keyboardVerticalOffset}
                >
                    <ScrollView
                        ref={scrollViewRef}
                        style={styles.flex}
                        keyboardShouldPersistTaps="handled"
                        contentContainerStyle={styles.scrollContent}
                    >
                        <View style={styles.permissionContent}>
                            <View style={styles.permissionHeader}>
                                <Ionicons name="location" size={LOCATION_HEADER_ICON_SIZE} color={COLORS.PRIMARY} />
                                <Text style={styles.permissionTitle} accessibilityRole="header">
                                    {LOCATION_COPY.PERMISSION_TITLE}
                                </Text>
                            </View>

                            <Text style={styles.explanation}>{LOCATION_COPY.PERMISSION_EXPLANATION}</Text>

                            {currentStep === 1 ? (
                                <PermissionStepCard
                                    step={1}
                                    title={LOCATION_COPY.STEP_ENABLE_TITLE}
                                    actionLabel={LOCATION_COPY.OPEN_LOCATION_SETTINGS}
                                    actionHint={LOCATION_COPY.OPEN_SETTINGS_HINT}
                                    actionIcon="settings-outline"
                                    onAction={openLocationSettings}
                                    linkLabel={LOCATION_COPY.ALREADY_ENABLED}
                                    linkHint={LOCATION_COPY.ALREADY_ENABLED_HINT}
                                    onLinkPress={goToApplyStep}
                                />
                            ) : (
                                <PermissionStepCard
                                    step={2}
                                    title={LOCATION_COPY.STEP_APPLY_TITLE}
                                    actionLabel={LOCATION_COPY.REFRESH_APP}
                                    actionHint={LOCATION_COPY.REFRESH_APP_HINT}
                                    actionIcon="refresh-outline"
                                    onAction={refreshApp}
                                    linkLabel={LOCATION_COPY.GO_BACK}
                                    linkHint={LOCATION_COPY.GO_BACK_HINT}
                                    onLinkPress={goToEnableStep}
                                />
                            )}

                            <View style={styles.orDivider}>
                                <View style={styles.orDividerLine} />
                                <Text style={styles.orDividerText}>{LOCATION_COPY.OR}</Text>
                                <View style={styles.orDividerLine} />
                            </View>

                            <ManualLocationForm
                                request={request}
                                onResolved={handleResolved}
                                title={ACTION_LABELS.ENTER_LOCATION_MANUALLY}
                                submitLabel={LOCATION_COPY.SUBMIT_LOCATION}
                                submitIcon="send-outline"
                                fieldRef={fieldRef}
                                onInputFocus={scrollFieldIntoView}
                            />

                            <LocationErrorText message={request.error} />

                            <View style={styles.dropdownScrollRoom} />
                        </View>
                    </ScrollView>
                </KeyboardAvoidingView>
            </SafeAreaView>
        </ErrorBoundary>
    );
}
