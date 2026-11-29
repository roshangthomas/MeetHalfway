import React, { Component, ErrorInfo, ReactNode } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { ACTION_LABELS, BORDER_RADIUS, COLORS, ERROR_MESSAGES, FONT_SIZES, SPACING } from '../constants';
import { logger } from '../utils/logger';
import { resetToHome } from '../navigation/navigationRef';

interface Props {
    children: ReactNode;
}

interface State {
    hasError: boolean;
}

/**
 * Catches render errors below it and shows a generic message (details go to the log only).
 * "Try Again" re-renders the children; "Go to Home" replaces the stack with a fresh Home so a
 * screen that keeps failing can be left.
 */
export class ErrorBoundary extends Component<Props, State> {
    public state: State = {
        hasError: false,
    };

    public static getDerivedStateFromError(): State {
        return { hasError: true };
    }

    public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
        logger.error('Uncaught error:', error, errorInfo.componentStack);
    }

    public resetError = () => {
        this.setState({ hasError: false });
    };

    public goHome = () => {
        resetToHome();
        this.setState({ hasError: false });
    };

    public render() {
        if (!this.state.hasError) {
            return this.props.children;
        }

        return (
            <View style={styles.container}>
                <Text style={styles.errorTitle} accessibilityRole="header">
                    {ERROR_MESSAGES.UNEXPECTED_ERROR_TITLE}
                </Text>
                <Text style={styles.errorText}>{ERROR_MESSAGES.UNEXPECTED_ERROR_BODY}</Text>
                <TouchableOpacity
                    style={styles.retryButton}
                    onPress={this.resetError}
                    accessibilityLabel={ACTION_LABELS.TRY_AGAIN}
                    accessibilityRole="button"
                >
                    <Text style={styles.retryButtonText}>{ACTION_LABELS.TRY_AGAIN}</Text>
                </TouchableOpacity>
                <TouchableOpacity
                    style={styles.homeButton}
                    onPress={this.goHome}
                    accessibilityLabel={ACTION_LABELS.GO_HOME}
                    accessibilityRole="button"
                >
                    <Text style={styles.homeButtonText}>{ACTION_LABELS.GO_HOME}</Text>
                </TouchableOpacity>
            </View>
        );
    }
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        padding: SPACING.LARGE,
        backgroundColor: COLORS.BACKGROUND,
    },
    errorTitle: {
        fontSize: FONT_SIZES.XL,
        fontWeight: '600',
        color: COLORS.TEXT,
        marginBottom: SPACING.SMALL,
    },
    // TEXT_SECONDARY is 4.4:1 on BACKGROUND; the tint-safe grey passes AA.
    errorText: {
        color: COLORS.TEXT_SECONDARY_ON_TINT,
        textAlign: 'center',
        marginBottom: SPACING.XL,
        fontSize: FONT_SIZES.LARGE,
    },
    retryButton: {
        backgroundColor: COLORS.PRIMARY_STRONG,
        paddingHorizontal: SPACING.XL,
        paddingVertical: SPACING.MEDIUM,
        borderRadius: BORDER_RADIUS.MEDIUM,
        alignSelf: 'stretch',
        alignItems: 'center',
    },
    retryButtonText: {
        color: COLORS.WHITE,
        fontSize: FONT_SIZES.LARGE,
        fontWeight: '600',
    },
    homeButton: {
        marginTop: SPACING.MEDIUM,
        paddingHorizontal: SPACING.XL,
        paddingVertical: SPACING.MEDIUM,
        borderRadius: BORDER_RADIUS.MEDIUM,
        borderWidth: 1,
        borderColor: COLORS.PRIMARY_TEXT,
        alignSelf: 'stretch',
        alignItems: 'center',
    },
    homeButtonText: {
        color: COLORS.PRIMARY_TEXT,
        fontSize: FONT_SIZES.LARGE,
        fontWeight: '600',
    },
});
