import { AccessibilityInfo, Platform } from 'react-native';
import { renderHook } from '@testing-library/react-native';
import { useScreenReaderAnnouncement } from '../useScreenReaderAnnouncement';

const announce = jest.mocked(AccessibilityInfo.announceForAccessibilityWithOptions);

async function renderAnnouncement(initialMessage: string | null) {
    return renderHook(({ message }: { message: string | null }) => useScreenReaderAnnouncement(message), {
        initialProps: { message: initialMessage },
    });
}

beforeEach(() => {
    jest.restoreAllMocks();
    announce.mockClear();
    jest.replaceProperty(Platform, 'OS', 'ios');
});

describe('useScreenReaderAnnouncement', () => {
    it('should queue the message for VoiceOver when it appears on iOS', async () => {
        const { rerender } = await renderAnnouncement(null);

        await rerender({ message: 'Network error.' });

        expect(announce).toHaveBeenCalledTimes(1);
        expect(announce).toHaveBeenCalledWith('Network error.', { queue: true });
    });

    it('should announce a message that is present on mount', async () => {
        await renderAnnouncement('Network error.');

        expect(announce).toHaveBeenCalledWith('Network error.', { queue: true });
    });

    it('should not announce when there is no message', async () => {
        await renderAnnouncement(null);

        expect(announce).not.toHaveBeenCalled();
    });

    it('should not repeat a message on re-render while it stays the same', async () => {
        const { rerender } = await renderAnnouncement('Network error.');

        await rerender({ message: 'Network error.' });

        expect(announce).toHaveBeenCalledTimes(1);
    });

    it('should announce the same message again after it was cleared', async () => {
        const { rerender } = await renderAnnouncement('Network error.');

        await rerender({ message: null });
        await rerender({ message: 'Network error.' });

        expect(announce).toHaveBeenCalledTimes(2);
    });

    it('should leave Android to the live region instead of announcing twice', async () => {
        jest.replaceProperty(Platform, 'OS', 'android');

        await renderAnnouncement('Network error.');

        expect(announce).not.toHaveBeenCalled();
    });
});
