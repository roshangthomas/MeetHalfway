import React, { useCallback, useMemo, type Ref } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import {
    BottomSheetBackdrop,
    BottomSheetModal,
    BottomSheetView,
    type BottomSheetBackdropProps,
} from '@gorhom/bottom-sheet';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, MIN_TOUCH_TARGET, SHEET_RADIUS, SPACING, TYPE_SCALE } from '../../constants';

const OPTION_ICON_SIZE = 20;
const CHECK_ICON_SIZE = 22;
const GRABBER_WIDTH = 36;
const GRABBER_HEIGHT = 5;

const renderBackdrop = (props: BottomSheetBackdropProps) => (
    <BottomSheetBackdrop {...props} appearsOnIndex={0} disappearsOnIndex={-1} pressBehavior="close" />
);

interface PickerSheetProps {
    title: string;
    children: React.ReactNode;
    /** Called once the sheet has closed, however it was closed. */
    onDismiss?: () => void;
    ref?: Ref<BottomSheetModal>;
}

/**
 * Bottom-sheet modal for Home's travel-mode and category pickers. It renders in
 * the app's BottomSheetModalProvider portal, so it gets data through props only.
 */
export function PickerSheet({ title, children, onDismiss, ref }: PickerSheetProps) {
    const insets = useSafeAreaInsets();
    const contentStyle = useMemo(
        () => [styles.content, { paddingBottom: insets.bottom + SPACING.MEDIUM }],
        [insets.bottom],
    );

    return (
        <BottomSheetModal
            ref={ref}
            onDismiss={onDismiss}
            enableDynamicSizing
            backdropComponent={renderBackdrop}
            backgroundStyle={styles.background}
            handleIndicatorStyle={styles.grabber}
            accessible={false}
        >
            <BottomSheetView style={contentStyle}>
                <Text style={styles.title} accessibilityRole="header">
                    {title}
                </Text>
                {children}
            </BottomSheetView>
        </BottomSheetModal>
    );
}

interface PickerOptionProps<T extends string> {
    value: T;
    label: string;
    icon?: React.ComponentProps<typeof Ionicons>['name'];
    isSelected: boolean;
    role: 'radio' | 'checkbox';
    onPress: (value: T) => void;
    accessibilityHint?: string;
}

/** One 52pt row in a picker: icon, label and a check when selected. */
export function PickerOption<T extends string>({
    value,
    label,
    icon,
    isSelected,
    role,
    onPress,
    accessibilityHint,
}: PickerOptionProps<T>) {
    const handlePress = useCallback(() => onPress(value), [onPress, value]);
    const accessibilityState = useMemo(() => ({ checked: isSelected }), [isSelected]);

    return (
        <Pressable
            style={({ pressed }) => [styles.option, pressed && styles.optionPressed]}
            onPress={handlePress}
            accessibilityRole={role}
            accessibilityLabel={label}
            accessibilityHint={accessibilityHint}
            accessibilityState={accessibilityState}
        >
            {icon && <Ionicons name={icon} size={OPTION_ICON_SIZE} color={COLORS.TEXT} />}
            <Text style={[styles.optionLabel, isSelected && styles.optionLabelSelected]}>{label}</Text>
            <View style={styles.check}>
                {isSelected && <Ionicons name="checkmark-circle" size={CHECK_ICON_SIZE} color={COLORS.PRIMARY_TEXT} />}
            </View>
        </Pressable>
    );
}

const styles = StyleSheet.create({
    background: {
        backgroundColor: COLORS.SURFACE,
        borderTopLeftRadius: SHEET_RADIUS,
        borderTopRightRadius: SHEET_RADIUS,
    },
    grabber: {
        width: GRABBER_WIDTH,
        height: GRABBER_HEIGHT,
        backgroundColor: COLORS.GRAY_LIGHT,
    },
    content: {
        paddingHorizontal: SPACING.LARGE,
        paddingTop: SPACING.SMALL,
    },
    title: {
        fontSize: TYPE_SCALE.HEADING,
        fontWeight: '700',
        color: COLORS.TEXT,
        marginBottom: SPACING.SMALL,
    },
    option: {
        minHeight: MIN_TOUCH_TARGET + SPACING.SMALL,
        flexDirection: 'row',
        alignItems: 'center',
        gap: SPACING.MEDIUM - SPACING.XS,
        borderBottomWidth: StyleSheet.hairlineWidth,
        borderBottomColor: COLORS.SKELETON,
    },
    optionPressed: {
        opacity: 0.7,
    },
    optionLabel: {
        flex: 1,
        fontSize: TYPE_SCALE.BODY,
        color: COLORS.TEXT,
    },
    optionLabelSelected: {
        fontWeight: '600',
    },
    check: {
        width: CHECK_ICON_SIZE,
        alignItems: 'center',
    },
});
