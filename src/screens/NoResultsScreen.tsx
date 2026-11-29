import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { RootStackParamList } from '../types';
import {
    COLORS,
    SPACING,
    FONT_SIZES,
    BORDER_RADIUS,
    SCREEN_SAFE_AREA_EDGES,
    MIN_TOUCH_TARGET,
    ERROR_MESSAGES,
    ACTION_LABELS,
    NO_RESULTS_COPY,
} from '../constants';
import { ErrorBoundary } from '../components/ErrorBoundary';
import { useScreenReaderAnnouncement } from '../hooks/useScreenReaderAnnouncement';
import { isKnownErrorMessage } from '../utils';

type NoResultsScreenProps = NativeStackScreenProps<RootStackParamList, 'NoResults'>;

const NO_RESULTS_MESSAGES: ReadonlySet<string> = new Set([
    ERROR_MESSAGES.NO_VENUES_FOUND,
    ERROR_MESSAGES.NO_PLACES_FOUND,
    ERROR_MESSAGES.NO_PLACES_FOUND_GENERIC,
]);

export const NoResultsScreen = ({ navigation, route }: NoResultsScreenProps) => {
    const { errorMessage } = route.params;
    // Only app messages are shown; anything else falls back to the generic empty-search text.
    const message = errorMessage && isKnownErrorMessage(errorMessage) ? errorMessage : ERROR_MESSAGES.NO_VENUES_FOUND;
    const isEmptySearch = NO_RESULTS_MESSAGES.has(message);
    const title = isEmptySearch ? NO_RESULTS_COPY.TITLE : NO_RESULTS_COPY.ERROR_TITLE;
    const actionLabel = isEmptySearch ? ACTION_LABELS.RETURN_TO_SEARCH : ACTION_LABELS.TRY_AGAIN;
    // The search ran on Home, so say what happened instead of leaving VoiceOver on the header title.
    useScreenReaderAnnouncement(NO_RESULTS_COPY.announcement(title, message));

    // popTo returns to the existing Home, so the participants and settings are still filled in.
    const handleGoBack = () => {
        navigation.popTo('Home');
    };

    return (
        <ErrorBoundary>
            <SafeAreaView edges={SCREEN_SAFE_AREA_EDGES} style={styles.container}>
                <View style={styles.content}>
                    <Text style={styles.title} accessibilityRole="header">
                        {title}
                    </Text>
                    <Text style={styles.message}>{message}</Text>
                    {isEmptySearch && (
                        <>
                            <Text style={styles.suggestion}>{NO_RESULTS_COPY.SUGGESTION}</Text>
                            <View style={styles.bulletPoints}>
                                {NO_RESULTS_COPY.TIPS.map((tip) => (
                                    <Text key={tip} style={styles.bulletPoint} accessibilityLabel={tip}>
                                        {NO_RESULTS_COPY.bullet(tip)}
                                    </Text>
                                ))}
                            </View>
                        </>
                    )}
                    <TouchableOpacity
                        style={styles.button}
                        onPress={handleGoBack}
                        accessibilityRole="button"
                        accessibilityLabel={actionLabel}
                        accessibilityHint={NO_RESULTS_COPY.TRY_AGAIN_HINT}
                    >
                        <Text style={styles.buttonText}>{actionLabel}</Text>
                    </TouchableOpacity>
                </View>
            </SafeAreaView>
        </ErrorBoundary>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: COLORS.SURFACE,
    },
    content: {
        flex: 1,
        padding: SPACING.LARGE,
        justifyContent: 'center',
        alignItems: 'center',
    },
    title: {
        fontSize: FONT_SIZES.XXL,
        fontWeight: 'bold',
        marginBottom: SPACING.LARGE,
        textAlign: 'center',
        color: COLORS.TEXT,
    },
    message: {
        fontSize: FONT_SIZES.LARGE,
        textAlign: 'center',
        marginBottom: SPACING.LARGE,
        color: COLORS.TEXT_SECONDARY,
    },
    suggestion: {
        fontSize: FONT_SIZES.LARGE,
        fontWeight: 'bold',
        marginBottom: SPACING.SMALL,
        color: COLORS.TEXT,
    },
    bulletPoints: {
        alignSelf: 'flex-start',
        marginBottom: SPACING.XL,
    },
    bulletPoint: {
        fontSize: FONT_SIZES.LARGE,
        marginBottom: SPACING.XS,
        color: COLORS.TEXT_SECONDARY,
    },
    button: {
        minHeight: MIN_TOUCH_TARGET,
        justifyContent: 'center',
        backgroundColor: COLORS.PRIMARY_STRONG,
        paddingVertical: SPACING.MEDIUM,
        paddingHorizontal: SPACING.XL,
        borderRadius: BORDER_RADIUS.MEDIUM,
    },
    buttonText: {
        color: COLORS.SURFACE,
        fontSize: FONT_SIZES.LARGE,
        fontWeight: 'bold',
    },
});
