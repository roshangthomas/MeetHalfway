import React from 'react';
import { act, render, screen } from '@testing-library/react-native';
import { AnimatedSplash } from '../AnimatedSplash';
import { AA_LARGE_TEXT, AA_SMALL_TEXT, renderedTextContrast } from '../../test-utils/contrast';

jest.mock('lottie-react-native', () => {
    const { View: MockView } = jest.requireActual<typeof import('react-native')>('react-native');
    return { __esModule: true, default: () => <MockView testID="splash-animation" /> };
});

const DURATION_MS = 1000;

beforeEach(() => {
    jest.useFakeTimers();
});

afterEach(() => {
    jest.useRealTimers();
});

describe('AnimatedSplash', () => {
    it('should show the app name and the default message', async () => {
        await render(<AnimatedSplash />);

        expect(screen.getByText('Whats Halfway')).toBeOnTheScreen();
        expect(screen.getByText('Getting app ready...')).toBeOnTheScreen();
    });

    it('should call onAnimationFinish once the duration has passed', async () => {
        const onAnimationFinish = jest.fn();
        await render(<AnimatedSplash onAnimationFinish={onAnimationFinish} duration={DURATION_MS} />);

        await act(async () => {
            jest.advanceTimersByTime(DURATION_MS - 1);
        });
        expect(onAnimationFinish).not.toHaveBeenCalled();

        await act(async () => {
            jest.advanceTimersByTime(1);
        });
        expect(onAnimationFinish).toHaveBeenCalledTimes(1);
    });

    it('should not call onAnimationFinish after it unmounts', async () => {
        const onAnimationFinish = jest.fn();
        const { unmount } = await render(<AnimatedSplash onAnimationFinish={onAnimationFinish} duration={DURATION_MS} />);

        await unmount();
        jest.advanceTimersByTime(DURATION_MS);

        expect(onAnimationFinish).not.toHaveBeenCalled();
    });

    it('should render the 24pt bold app name with at least 3:1 contrast', async () => {
        await render(<AnimatedSplash />);

        expect(renderedTextContrast(screen.getByText('Whats Halfway'))).toBeGreaterThanOrEqual(AA_LARGE_TEXT);
    });

    it('should render the message with at least 4.5:1 contrast', async () => {
        await render(<AnimatedSplash message="Getting everything ready..." />);

        expect(renderedTextContrast(screen.getByText('Getting everything ready...'))).toBeGreaterThanOrEqual(AA_SMALL_TEXT);
    });
});
