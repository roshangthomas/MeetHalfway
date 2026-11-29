import React from 'react';
import { Platform, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import type { ViewInstance } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import {
    BORDER_RADIUS,
    COLORS,
    FONT_SIZES,
    LOCATION_COPY,
    MIN_TOUCH_TARGET,
    SHADOWS,
    SPACING,
} from '../../constants';
import { LocationInput } from '../LocationInput';
import { useManualLocationSubmit, type ManualLocationSubmitOptions } from '../../hooks/useManualLocationSubmit';
import { DISABLED_OPACITY, LOCATION_ICON_SIZE } from './locationLayout';

type IoniconName = React.ComponentProps<typeof Ionicons>['name'];

/** Keeps the card (and the address dropdown inside it) above the content that follows. */
const DROPDOWN_LAYER = 998;

interface ManualLocationFormProps extends ManualLocationSubmitOptions {
    title: string;
    submitLabel: string;
    submitIcon?: IoniconName;
    /** Wraps the address field, so the screen can scroll it into view when it is focused. */
    fieldRef?: React.Ref<ViewInstance>;
    onInputFocus?: () => void;
    /** Shown in the card above the title. */
    header?: React.ReactNode;
    /** Shown in the card below the submit button. */
    children?: React.ReactNode;
}

/**
 * Card for typing or picking an address and resolving it to the user's starting location.
 * Loading and errors go through `request`, which the screen shares with its other actions
 * and shows (LoadingOverlay, LocationErrorText) outside the card.
 */
export const ManualLocationForm = React.memo<ManualLocationFormProps>(
    ({ request, initialAddress, onResolved, title, submitLabel, submitIcon, fieldRef, onInputFocus, header, children }) => {
        const { address, canSubmit, changeAddress, selectPlace, submit } = useManualLocationSubmit({
            request,
            initialAddress,
            onResolved,
        });

        return (
            <View style={styles.card}>
                {header}
                <Text style={styles.title} accessibilityRole="header">
                    {title}
                </Text>
                <View ref={fieldRef}>
                    <LocationInput
                        value={address}
                        onChangeText={changeAddress}
                        onPlaceSelected={selectPlace}
                        placeholder={LOCATION_COPY.ADDRESS_PLACEHOLDER}
                        accessibilityLabel={title}
                        onInputFocus={onInputFocus}
                    />
                </View>
                <TouchableOpacity
                    style={[styles.submitButton, !canSubmit && styles.submitButtonDisabled]}
                    onPress={submit}
                    disabled={!canSubmit}
                    accessibilityRole="button"
                    accessibilityLabel={submitLabel}
                    accessibilityHint={LOCATION_COPY.SUBMIT_HINT}
                >
                    {submitIcon ? <Ionicons name={submitIcon} size={LOCATION_ICON_SIZE} color={COLORS.WHITE} /> : null}
                    <Text style={styles.submitText}>{submitLabel}</Text>
                </TouchableOpacity>
                {children}
            </View>
        );
    }
);

ManualLocationForm.displayName = 'ManualLocationForm';

const styles = StyleSheet.create({
    card: {
        width: '100%',
        marginBottom: SPACING.MEDIUM,
        padding: SPACING.MEDIUM,
        borderRadius: BORDER_RADIUS.XL,
        backgroundColor: COLORS.SURFACE,
        ...SHADOWS.MEDIUM,
        zIndex: DROPDOWN_LAYER,
        elevation: Platform.OS === 'android' ? DROPDOWN_LAYER : 0,
    },
    title: {
        fontSize: FONT_SIZES.LARGE,
        fontWeight: '600',
        color: COLORS.TEXT,
        marginBottom: SPACING.SMALL,
    },
    submitButton: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: SPACING.SMALL,
        minHeight: MIN_TOUCH_TARGET,
        marginTop: SPACING.MEDIUM,
        paddingVertical: SPACING.SMALL,
        borderRadius: BORDER_RADIUS.LARGE,
        // PRIMARY_STRONG: white text on PRIMARY is below 4.5:1.
        backgroundColor: COLORS.PRIMARY_STRONG,
    },
    submitButtonDisabled: {
        opacity: DISABLED_OPACITY,
    },
    submitText: {
        color: COLORS.WHITE,
        fontSize: FONT_SIZES.LARGE,
        fontWeight: '600',
    },
});
