import React from 'react';
import { AccessibilityInfo } from 'react-native';
import { act, render, screen } from '@testing-library/react-native';
import NetInfo, { NetInfoState } from '@react-native-community/netinfo';
import { OfflineNotice } from '../OfflineNotice';
import { ERROR_MESSAGES } from '../../constants';
import { AA_SMALL_TEXT, renderedTextContrast } from '../../test-utils/contrast';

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
jest.mock('@expo/vector-icons', () => jest.requireActual('../../test-utils/vectorIcons'));

async function setConnected(isConnected: boolean) {
    await act(async () => mockListeners.forEach((listener) => listener({ isConnected })));
}

const announce = jest.mocked(AccessibilityInfo.announceForAccessibility);

beforeEach(() => {
    mockListeners.length = 0;
    announce.mockClear();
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

    it.each([ERROR_MESSAGES.OFFLINE_TITLE, ERROR_MESSAGES.OFFLINE_BODY])(
        'should render "%s" with at least 4.5:1 contrast',
        async (text) => {
            await render(<OfflineNotice />);
            await setConnected(false);

            expect(renderedTextContrast(screen.getByText(text))).toBeGreaterThanOrEqual(AA_SMALL_TEXT);
        },
    );

    it('should unsubscribe from connectivity changes on unmount', async () => {
        const { unmount } = await render(<OfflineNotice />);
        const unsubscribe = jest.mocked(NetInfo.addEventListener).mock.results[0].value;

        await unmount();

        expect(unsubscribe).toHaveBeenCalled();
    });

    it('should announce the lost connection once when going offline, for VoiceOver', async () => {
        await render(<OfflineNotice />);
        await setConnected(true);

        await setConnected(false);
        await setConnected(false);

        expect(announce).toHaveBeenCalledTimes(1);
        expect(announce).toHaveBeenCalledWith(expect.stringContaining(ERROR_MESSAGES.OFFLINE_TITLE));
    });

    it('should not announce anything on mount while online', async () => {
        await render(<OfflineNotice />);
        await setConnected(true);

        expect(announce).not.toHaveBeenCalled();
    });

    it('should announce again after the connection comes back and drops again', async () => {
        await render(<OfflineNotice />);

        await setConnected(false);
        await setConnected(true);
        await setConnected(false);

        expect(announce).toHaveBeenCalledTimes(2);
    });
});
