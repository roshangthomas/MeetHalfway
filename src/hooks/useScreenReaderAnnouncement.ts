import { useEffect } from 'react';
import { AccessibilityInfo, Platform } from 'react-native';

/**
 * Reads `message` out to VoiceOver whenever it appears or changes.
 *
 * `accessibilityLiveRegion` only reaches TalkBack, so render the message in a Text with a
 * live region for Android and call this for iOS. The announcement is queued behind whatever
 * VoiceOver is already saying (the button just pressed, or a screen's title after a push)
 * instead of cutting it off.
 */
export function useScreenReaderAnnouncement(message: string | null | undefined): void {
    useEffect(() => {
        if (!message || Platform.OS !== 'ios') {
            return;
        }
        AccessibilityInfo.announceForAccessibilityWithOptions(message, { queue: true });
    }, [message]);
}
