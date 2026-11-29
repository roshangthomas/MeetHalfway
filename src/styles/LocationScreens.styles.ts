import { StyleSheet } from 'react-native';
import { BORDER_RADIUS, COLORS, FONT_SIZES, MIN_TOUCH_TARGET, SPACING, TYPE_SCALE } from '../constants';
import { BODY_LINE_HEIGHT, DROPDOWN_SCROLL_ROOM } from '../components/location/locationLayout';

/** Shared by LocationPermissionScreen and ChangeLocationScreen. */
export const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: COLORS.BACKGROUND,
    },
    flex: {
        flex: 1,
    },
    scrollContent: {
        flexGrow: 1,
    },
    content: {
        padding: SPACING.MEDIUM,
        paddingTop: SPACING.LARGE,
    },

    // --- Location permission screen ---
    permissionContent: {
        padding: SPACING.SMALL,
    },
    permissionHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: SPACING.SMALL,
        marginBottom: SPACING.MEDIUM,
        paddingTop: SPACING.SMALL,
    },
    permissionTitle: {
        fontSize: TYPE_SCALE.HEADING,
        fontWeight: '700',
        color: COLORS.TEXT,
    },
    explanation: {
        fontSize: FONT_SIZES.MEDIUM,
        color: COLORS.TEXT_SECONDARY_ON_TINT,
        textAlign: 'center',
        marginBottom: SPACING.MEDIUM,
        paddingHorizontal: SPACING.LARGE,
        lineHeight: BODY_LINE_HEIGHT,
    },
    orDivider: {
        flexDirection: 'row',
        alignItems: 'center',
        marginVertical: SPACING.SMALL,
    },
    orDividerLine: {
        flex: 1,
        height: 1,
        backgroundColor: COLORS.GRAY_LIGHT,
    },
    orDividerText: {
        paddingHorizontal: SPACING.MEDIUM,
        color: COLORS.TEXT_SECONDARY_ON_TINT,
        fontWeight: '600',
        fontSize: TYPE_SCALE.META,
    },
    dropdownScrollRoom: {
        height: DROPDOWN_SCROLL_ROOM,
    },

    // --- Change location screen ---
    preciseLocationBanner: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: SPACING.SMALL,
        minHeight: MIN_TOUCH_TARGET,
        padding: SPACING.SMALL,
        marginBottom: SPACING.MEDIUM,
        borderRadius: BORDER_RADIUS.MEDIUM,
        borderWidth: 1,
        borderColor: COLORS.WARNING_BANNER_BORDER,
        backgroundColor: COLORS.WARNING_BANNER_BG,
    },
    preciseLocationText: {
        flex: 1,
        fontSize: TYPE_SCALE.META,
        color: COLORS.WARNING_BANNER_TEXT,
    },
    deniedNotice: {
        marginBottom: SPACING.MEDIUM,
        padding: SPACING.SMALL,
    },
    deniedTitle: {
        fontSize: FONT_SIZES.XL,
        fontWeight: '700',
        color: COLORS.TEXT,
        marginBottom: SPACING.SMALL,
        textAlign: 'center',
    },
    deniedText: {
        fontSize: FONT_SIZES.MEDIUM,
        color: COLORS.TEXT,
        marginBottom: SPACING.SMALL,
        textAlign: 'center',
        lineHeight: BODY_LINE_HEIGHT,
    },
    // Dark text on the warning fill: white on WARNING is far below 4.5:1.
    settingsButton: {
        alignItems: 'center',
        justifyContent: 'center',
        minHeight: MIN_TOUCH_TARGET,
        marginVertical: SPACING.SMALL,
        borderRadius: BORDER_RADIUS.LARGE,
        backgroundColor: COLORS.WARNING,
    },
    settingsButtonText: {
        color: COLORS.TEXT,
        fontSize: FONT_SIZES.LARGE,
        fontWeight: '600',
    },
    secondaryButton: {
        alignItems: 'center',
        justifyContent: 'center',
        minHeight: MIN_TOUCH_TARGET,
        marginTop: SPACING.SMALL,
        borderRadius: BORDER_RADIUS.LARGE,
        borderWidth: 1,
        borderColor: COLORS.PRIMARY,
        backgroundColor: COLORS.SURFACE,
    },
    secondaryButtonText: {
        color: COLORS.PRIMARY_TEXT,
        fontSize: FONT_SIZES.LARGE,
        fontWeight: '600',
    },
});
