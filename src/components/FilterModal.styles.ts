import { StyleSheet } from 'react-native';
import { BORDER_RADIUS, COLORS, FONT_SIZES, MIN_TOUCH_TARGET, SHEET_RADIUS, SPACING, TYPE_SCALE } from '../constants';

/** Reviews field width: fits a four-digit count. */
const REVIEWS_INPUT_WIDTH = 80;

export const styles = StyleSheet.create({
    backdrop: {
        flex: 1,
        backgroundColor: COLORS.OVERLAY,
        justifyContent: 'flex-end',
    },
    sheet: {
        backgroundColor: COLORS.BACKGROUND,
        borderTopLeftRadius: SHEET_RADIUS,
        borderTopRightRadius: SHEET_RADIUS,
        maxHeight: '90%',
    },
    header: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingHorizontal: SPACING.LARGE,
        paddingVertical: SPACING.MEDIUM,
        borderBottomWidth: 1,
        borderBottomColor: COLORS.GRAY_LIGHT,
    },
    title: {
        fontSize: TYPE_SCALE.HEADING,
        fontWeight: '700',
        color: COLORS.TEXT,
    },
    closeButton: {
        minWidth: MIN_TOUCH_TARGET,
        minHeight: MIN_TOUCH_TARGET,
        alignItems: 'center',
        justifyContent: 'center',
    },
    // Lets the filters scroll while the header and buttons stay visible on short screens.
    scrollView: {
        flexShrink: 1,
    },
    section: {
        padding: SPACING.LARGE,
        borderBottomWidth: 1,
        borderBottomColor: COLORS.GRAY_LIGHT,
    },
    sectionTitle: {
        fontSize: FONT_SIZES.XL,
        fontWeight: '600',
        color: COLORS.TEXT,
        marginBottom: SPACING.MEDIUM,
    },
    sliderContainer: {
        alignItems: 'center',
    },
    slider: {
        width: '100%',
        height: MIN_TOUCH_TARGET,
    },
    secondaryText: {
        fontSize: FONT_SIZES.LARGE,
        color: COLORS.TEXT_SECONDARY_ON_TINT,
    },
    stars: {
        flexDirection: 'row',
        gap: SPACING.XS,
        marginBottom: SPACING.SMALL,
    },
    prices: {
        flexDirection: 'row',
        gap: SPACING.SMALL,
        marginBottom: SPACING.SMALL,
    },
    priceSymbol: {
        fontSize: TYPE_SCALE.HEADING,
        fontWeight: '600',
    },
    priceActive: {
        color: COLORS.TEXT,
    },
    priceInactive: {
        color: COLORS.GRAY_LIGHT,
    },
    inputRow: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    textInput: {
        borderWidth: 1,
        borderColor: COLORS.GRAY_LIGHT,
        borderRadius: BORDER_RADIUS.MEDIUM,
        padding: SPACING.SMALL,
        minHeight: MIN_TOUCH_TARGET,
        width: REVIEWS_INPUT_WIDTH,
        fontSize: FONT_SIZES.LARGE,
        color: COLORS.TEXT,
        marginRight: SPACING.SMALL,
    },
    textInputError: {
        borderColor: COLORS.ERROR,
    },
    errorText: {
        color: COLORS.ERROR,
        fontSize: FONT_SIZES.MEDIUM,
        marginTop: SPACING.XS,
    },
    buttonRow: {
        flexDirection: 'row',
        gap: SPACING.SMALL,
        padding: SPACING.LARGE,
        borderTopWidth: 1,
        borderTopColor: COLORS.GRAY_LIGHT,
    },
    resetButton: {
        minHeight: MIN_TOUCH_TARGET,
        justifyContent: 'center',
        paddingHorizontal: SPACING.LARGE,
        borderRadius: BORDER_RADIUS.MEDIUM,
        borderWidth: 1,
        borderColor: COLORS.PRIMARY_TEXT,
    },
    resetButtonText: {
        color: COLORS.PRIMARY_TEXT,
        fontSize: FONT_SIZES.LARGE,
        fontWeight: '600',
    },
    applyButton: {
        flex: 1,
        minHeight: MIN_TOUCH_TARGET,
        justifyContent: 'center',
        alignItems: 'center',
        paddingHorizontal: SPACING.LARGE,
        borderRadius: BORDER_RADIUS.MEDIUM,
        backgroundColor: COLORS.PRIMARY_STRONG,
    },
    applyButtonDisabled: {
        backgroundColor: COLORS.GRAY_LIGHT,
    },
    applyButtonText: {
        color: COLORS.WHITE,
        fontSize: FONT_SIZES.LARGE,
        fontWeight: '600',
    },
});
