import React, { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, View, Text, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import NetInfo, { NetInfoState } from '@react-native-community/netinfo';
import { FontAwesome } from '@expo/vector-icons';
import { COLORS, ERROR_MESSAGES, FONT_SIZES, SPACING } from '../constants';

const OFFLINE_ANNOUNCEMENT = `${ERROR_MESSAGES.OFFLINE_TITLE}. ${ERROR_MESSAGES.OFFLINE_BODY}`;
const ICON_SIZE = 16;

export const OfflineNotice: React.FC = () => {
    const [isConnected, setIsConnected] = useState<boolean>(true);
    const wasConnectedRef = useRef(true);
    const insets = useSafeAreaInsets();

    useEffect(() => {
        const unsubscribe = NetInfo.addEventListener((state: NetInfoState) => {
            const connected = state.isConnected ?? true;
            // The live region below only reaches TalkBack; VoiceOver needs an explicit announcement.
            if (wasConnectedRef.current && !connected) {
                AccessibilityInfo.announceForAccessibility(OFFLINE_ANNOUNCEMENT);
            }
            wasConnectedRef.current = connected;
            setIsConnected(connected);
        });

        return () => unsubscribe();
    }, []);

    if (isConnected) {
        return null;
    }

    return (
        <View
            style={[styles.container, { paddingTop: insets.top + SPACING.SMALL }]}
            accessible
            accessibilityRole="alert"
            accessibilityLiveRegion="polite"
        >
            <FontAwesome name="wifi" size={ICON_SIZE} color={COLORS.WHITE} />
            <View style={styles.textContainer}>
                <Text style={styles.title}>{ERROR_MESSAGES.OFFLINE_TITLE}</Text>
                <Text style={styles.subtitle}>{ERROR_MESSAGES.OFFLINE_BODY}</Text>
            </View>
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        backgroundColor: COLORS.OFFLINE_BG,
        paddingBottom: SPACING.MEDIUM,
        paddingHorizontal: SPACING.LARGE,
        flexDirection: 'row',
        alignItems: 'center',
        gap: SPACING.MEDIUM,
        width: '100%',
    },
    textContainer: {
        flex: 1,
    },
    title: {
        color: COLORS.WHITE,
        fontSize: FONT_SIZES.MEDIUM,
        fontWeight: '700',
    },
    subtitle: {
        color: COLORS.OFFLINE_TEXT_SECONDARY,
        fontSize: FONT_SIZES.SMALL,
    },
});
