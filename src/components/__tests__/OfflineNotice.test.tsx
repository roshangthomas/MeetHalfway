import React from 'react';
import { act, render, screen } from '@testing-library/react-native';
import NetInfo, { NetInfoState } from '@react-native-community/netinfo';
import { OfflineNotice } from '../OfflineNotice';

type NetInfoListener = (state: Pick<NetInfoState, 'isConnected'>) => void;

const mockListeners: NetInfoListener[] = [];

jest.mock('@react-native-community/netinfo', () => ({
    __esModule: true,
    default: {
        addEventListener: jest.fn((listener: NetInfoListener) => {
            mockListeners.push(listener);
            return jest.fn();
        }),
    },
}));
jest.mock('react-native-safe-area-context', () => ({
    useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('@expo/vector-icons', () => ({ FontAwesome: () => null }));

async function setConnected(isConnected: boolean) {
    await act(async () => mockListeners.forEach((listener) => listener({ isConnected })));
}

beforeEach(() => {
    mockListeners.length = 0;
});

describe('OfflineNotice', () => {
    it('should render nothing while connected', async () => {
        await render(<OfflineNotice />);
        await setConnected(true);

        expect(screen.queryByRole('alert')).toBeNull();
    });

    it('should announce the lost connection as an alert', async () => {
        await render(<OfflineNotice />);

        await setConnected(false);

        const alert = screen.getByRole('alert');
        expect(alert).toHaveTextContent(/No Internet Connection/);
        expect(alert).toHaveProp('accessibilityLiveRegion', 'polite');
    });

    it('should unsubscribe from connectivity changes on unmount', async () => {
        const { unmount } = await render(<OfflineNotice />);
        const unsubscribe = jest.mocked(NetInfo.addEventListener).mock.results[0].value;

        await unmount();

        expect(unsubscribe).toHaveBeenCalled();
    });
});
