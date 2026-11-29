import { StyleSheet, Platform } from 'react-native';
import { COLORS, SPACING, FONT_SIZES, BORDER_RADIUS, SHADOWS } from '../constants';

/** Shared by ChangeLocation and LocationPermission. */
export const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: COLORS.BACKGROUND,
    },
    scrollView: {
        flex: 1,
    },
    content: {
        padding: SPACING.MEDIUM,
        paddingTop: SPACING.LARGE,
    },
    inputContainer: {
        marginBottom: 12,
        width: '100%',
        zIndex: 998,
        backgroundColor: COLORS.SURFACE,
        borderRadius: 20,
        padding: SPACING.MEDIUM,
        ...SHADOWS.MEDIUM,
        elevation: Platform.OS === 'android' ? 998 : 0,
    },
    error: {
        color: COLORS.ERROR,
        textAlign: 'center',
        marginTop: 12,
        marginBottom: 12,
    },
    buttonDisabled: {
        opacity: 0.7,
    },
    button: {
        backgroundColor: COLORS.PRIMARY,
        padding: 14,
        borderRadius: BORDER_RADIUS.LARGE,
        alignItems: 'center',
        marginTop: 10,
        marginBottom: 12,
    },
    buttonText: {
        color: COLORS.SURFACE,
        fontSize: FONT_SIZES.LARGE,
        fontWeight: '600',
    },
    label: {
        fontSize: FONT_SIZES.LARGE,
        fontWeight: '600',
        marginBottom: 6,
        color: COLORS.TEXT,
    },
    secondaryButton: {
        backgroundColor: COLORS.SURFACE,
        borderWidth: 1,
        borderColor: COLORS.PRIMARY,
        marginTop: 6,
    },
    secondaryButtonText: {
        color: COLORS.PRIMARY,
        fontSize: FONT_SIZES.LARGE,
        fontWeight: '600',
    },
    warningButton: {
        backgroundColor: COLORS.WARNING,
        marginTop: 6,
        marginBottom: 6,
    },
    keyboardAvoidingContainer: {
        flex: 1,
    },
    scrollViewContent: {
        flexGrow: 1,
    },
    permissionMessageContainer: {
        marginBottom: SPACING.MEDIUM,
        padding: SPACING.SMALL,
    },
    permissionTitle: {
        fontSize: FONT_SIZES.XL,
        fontWeight: '700',
        color: COLORS.TEXT,
        marginBottom: SPACING.SMALL,
        textAlign: 'center',
    },
    permissionText: {
        fontSize: FONT_SIZES.MEDIUM,
        color: COLORS.TEXT,
        marginBottom: 12,
        textAlign: 'center',
        lineHeight: 20,
    },
    warningBanner: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: COLORS.WARNING_BANNER_BG,
        padding: 10,
        borderRadius: BORDER_RADIUS.MEDIUM,
        marginBottom: 15,
        borderWidth: 1,
        borderColor: COLORS.WARNING_BANNER_BORDER,
    },
    warningText: {
        flex: 1,
        marginLeft: SPACING.SMALL,
        fontSize: 13,
        color: COLORS.WARNING_BANNER_TEXT,
    },
});
