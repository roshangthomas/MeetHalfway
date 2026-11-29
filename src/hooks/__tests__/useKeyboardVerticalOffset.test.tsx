import React from 'react';
import { Platform } from 'react-native';
import { HeaderHeightContext } from '@react-navigation/elements';
import { renderHook } from '@testing-library/react-native';
import { useKeyboardVerticalOffset } from '../useKeyboardVerticalOffset';

const HEADER_HEIGHT = 103;

const HeaderHeight = ({ children }: { children: React.ReactNode }) => (
    <HeaderHeightContext.Provider value={HEADER_HEIGHT}>{children}</HeaderHeightContext.Provider>
);

afterEach(() => {
    jest.restoreAllMocks();
});

describe('useKeyboardVerticalOffset', () => {
    it('should offset by the real header height on iOS', async () => {
        jest.replaceProperty(Platform, 'OS', 'ios');

        const { result } = await renderHook(() => useKeyboardVerticalOffset(), { wrapper: HeaderHeight });

        expect(result.current).toBe(HEADER_HEIGHT);
    });

    it('should not offset on Android, where the window resizes for the keyboard', async () => {
        jest.replaceProperty(Platform, 'OS', 'android');

        const { result } = await renderHook(() => useKeyboardVerticalOffset(), { wrapper: HeaderHeight });

        expect(result.current).toBe(0);
    });
});
