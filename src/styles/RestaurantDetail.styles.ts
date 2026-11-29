import { StyleSheet } from 'react-native';
import { BORDER_RADIUS, COLORS, FONT_SIZES, MIN_TOUCH_TARGET, SPACING } from '../constants';
import { BODY_LINE_HEIGHT } from '../components/detail/detailLayout';

export const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: COLORS.SURFACE,
    },
    scrollView: {
        flex: 1,
    },
    scrollContent: {
        paddingBottom: SPACING.LARGE,
    },
    content: {
        paddingHorizontal: SPACING.LARGE,
        paddingTop: SPACING.LARGE,
    },

    // --- Name + open status ---
    nameRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'flex-start',
        marginBottom: SPACING.SMALL,
    },
    name: {
        fontSize: FONT_SIZES.XXL,
        fontWeight: '700',
        color: COLORS.TEXT,
        flex: 1,
        marginRight: SPACING.SMALL,
    },
    // Outlined on SURFACE: neither status colour reaches 4.5:1 as small text on its tinted fill.
    statusBadge: {
        paddingHorizontal: SPACING.SMALL,
        paddingVertical: SPACING.XS,
        borderRadius: BORDER_RADIUS.XL,
        borderWidth: 1,
        backgroundColor: COLORS.SURFACE,
        marginTop: SPACING.XS,
    },
    openBadge: {
        borderColor: COLORS.OPEN_TEXT,
    },
    closedBadge: {
        borderColor: COLORS.CLOSED_TEXT,
    },
    statusText: {
        fontWeight: '600',
        fontSize: FONT_SIZES.SMALL,
    },
    openText: {
        color: COLORS.SUCCESS_TEXT,
    },
    closedText: {
        color: COLORS.ERROR,
    },

    // --- Rating, price and type ---
    infoLine: {
        flexDirection: 'row',
        alignItems: 'center',
        flexWrap: 'wrap',
        marginBottom: SPACING.MEDIUM,
    },
    infoText: {
        fontSize: FONT_SIZES.MEDIUM,
        color: COLORS.TEXT_SECONDARY,
    },

    editorialSummary: {
        fontSize: FONT_SIZES.MEDIUM,
        color: COLORS.TEXT_SECONDARY,
        lineHeight: BODY_LINE_HEIGHT,
        marginBottom: SPACING.XS,
    },

    divider: {
        height: 1,
        backgroundColor: COLORS.GRAY_LIGHT,
        marginVertical: SPACING.MEDIUM,
    },

    // --- Details loading and failure ---
    statusContainer: {
        padding: SPACING.MEDIUM,
        alignItems: 'center',
        justifyContent: 'center',
    },
    loadingText: {
        fontSize: FONT_SIZES.MEDIUM,
        color: COLORS.TEXT_SECONDARY,
        marginTop: SPACING.SMALL,
    },
    errorText: {
        fontSize: FONT_SIZES.MEDIUM,
        color: COLORS.ERROR,
        textAlign: 'center',
        lineHeight: BODY_LINE_HEIGHT,
    },
    retryButton: {
        minHeight: MIN_TOUCH_TARGET,
        justifyContent: 'center',
        marginTop: SPACING.SMALL,
        paddingHorizontal: SPACING.XL,
        borderRadius: BORDER_RADIUS.LARGE,
        borderWidth: 1,
        borderColor: COLORS.PRIMARY,
    },
    retryButtonText: {
        fontSize: FONT_SIZES.MEDIUM,
        fontWeight: '600',
        color: COLORS.PRIMARY_TEXT,
    },
});
