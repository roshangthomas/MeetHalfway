import { Platform } from 'react-native';
// Installed with @react-navigation/native-stack, which provides the header height context.
import { useHeaderHeight } from '@react-navigation/elements';

/**
 * keyboardVerticalOffset for a KeyboardAvoidingView in a screen under the native-stack header:
 * the measured header height on iOS, 0 on Android (where the window resizes for the keyboard).
 */
export function useKeyboardVerticalOffset(): number {
    const headerHeight = useHeaderHeight();
    return Platform.OS === 'ios' ? headerHeight : 0;
}
