import { useCallback, useEffect, useRef } from 'react';
import { useWindowDimensions } from 'react-native';
import type { ScrollViewInstance, ViewInstance } from 'react-native';

/** Waits for the keyboard to open and the KeyboardAvoidingView to resize before measuring. */
const FOCUS_SCROLL_DELAY_MS = 300;
/** Where the field ends up, as a fraction of the window height from the top. */
const FIELD_TOP_RATIO = 0.2;

export interface ScrollFieldIntoView {
    scrollViewRef: React.RefObject<ScrollViewInstance | null>;
    fieldRef: React.RefObject<ViewInstance | null>;
    /** Call when the field gains focus: scrolls it near the top so its dropdown has room below. */
    scrollFieldIntoView: () => void;
}

/** Scrolls a ScrollView so a focused text field sits near the top of the window. */
export function useScrollFieldIntoView(): ScrollFieldIntoView {
    const scrollViewRef = useRef<ScrollViewInstance>(null);
    const fieldRef = useRef<ViewInstance>(null);
    const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const { height: windowHeight } = useWindowDimensions();

    useEffect(
        () => () => {
            if (timerRef.current) clearTimeout(timerRef.current);
        },
        []
    );

    const scrollFieldIntoView = useCallback(() => {
        if (timerRef.current) clearTimeout(timerRef.current);
        timerRef.current = setTimeout(() => {
            timerRef.current = null;
            fieldRef.current?.measureInWindow((_x, y) => {
                const offset = Math.max(0, y - windowHeight * FIELD_TOP_RATIO);
                scrollViewRef.current?.scrollTo({ y: offset, animated: true });
            });
        }, FOCUS_SCROLL_DELAY_MS);
    }, [windowHeight]);

    return { scrollViewRef, fieldRef, scrollFieldIntoView };
}
