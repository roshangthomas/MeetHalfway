import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';
import { logger } from '../utils/logger';

/**
 * Whether the system "reduce motion" setting is on. Starts as false, then follows
 * the setting for as long as the component is mounted. Decorative animations
 * (marker pulses, spinners) should stop when this is true.
 */
export function useReduceMotion(): boolean {
    const [isReduceMotionEnabled, setIsReduceMotionEnabled] = useState(false);

    useEffect(() => {
        let isMounted = true;

        const readSetting = async () => {
            try {
                const isEnabled = await AccessibilityInfo.isReduceMotionEnabled();
                if (isMounted) {
                    setIsReduceMotionEnabled(isEnabled);
                }
            } catch (error) {
                logger.warn('Could not read the reduce motion setting:', error);
            }
        };
        readSetting();

        const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', setIsReduceMotionEnabled);

        return () => {
            isMounted = false;
            subscription.remove();
        };
    }, []);

    return isReduceMotionEnabled;
}
