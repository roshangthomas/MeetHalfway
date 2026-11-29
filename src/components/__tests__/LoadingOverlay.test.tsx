import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { LoadingOverlay } from '../LoadingOverlay';
import { INFO_MESSAGES } from '../../constants';
import { AA_SMALL_TEXT, renderedTextContrast } from '../../test-utils/contrast';

jest.mock('lottie-react-native', () => {
    const { View: MockView } = jest.requireActual<typeof import('react-native')>('react-native');
    return { __esModule: true, default: () => <MockView testID="loading-animation" /> };
});

const TIMEOUT_MS = 30000;
const ALL = { includeHiddenElements: true };

beforeEach(() => {
    jest.useFakeTimers();
});

afterEach(() => {
    jest.useRealTimers();
});

describe('LoadingOverlay', () => {
    it('should not mount the animation while hidden', async () => {
        await render(<LoadingOverlay visible={false} />);

        expect(screen.queryByTestId('loading-animation', ALL)).toBeNull();
    });

    it('should hide the overlay from screen readers while hidden', async () => {
        await render(<LoadingOverlay visible={false} />);

        const overlay = screen.getByTestId('loading-overlay', ALL);
        expect(overlay).toHaveProp('importantForAccessibility', 'no-hide-descendants');
        expect(overlay).toHaveProp('accessibilityElementsHidden', true);
    });

    it('should show the animation and message while visible', async () => {
        await render(<LoadingOverlay visible />);

        expect(screen.getByTestId('loading-animation')).toBeOnTheScreen();
        expect(screen.getByText(INFO_MESSAGES.SEARCH_IN_PROGRESS)).toBeOnTheScreen();
    });

    it('should unmount the animation once hidden again', async () => {
        const { rerender } = await render(<LoadingOverlay visible />);

        await rerender(<LoadingOverlay visible={false} />);

        expect(screen.queryByTestId('loading-animation', ALL)).toBeNull();
    });

    it('should offer Cancel after the timeout and call onTimeout when pressed', async () => {
        const onTimeout = jest.fn();
        await render(<LoadingOverlay visible onTimeout={onTimeout} />);

        await act(async () => {
            jest.advanceTimersByTime(TIMEOUT_MS);
        });
        expect(screen.getByText(INFO_MESSAGES.SEARCH_TAKING_LONGER)).toBeOnTheScreen();
        await fireEvent.press(screen.getByRole('button', { name: 'Cancel search' }));

        expect(onTimeout).toHaveBeenCalledTimes(1);
    });

    it('should start the timeout again each time it becomes visible', async () => {
        const { rerender } = await render(<LoadingOverlay visible onTimeout={jest.fn()} />);
        await act(async () => {
            jest.advanceTimersByTime(TIMEOUT_MS);
        });

        await rerender(<LoadingOverlay visible={false} onTimeout={jest.fn()} />);
        await rerender(<LoadingOverlay visible onTimeout={jest.fn()} />);

        expect(screen.getByText(INFO_MESSAGES.SEARCH_IN_PROGRESS)).toBeOnTheScreen();
        expect(screen.queryByRole('button', { name: 'Cancel search' })).toBeNull();
    });

    it.each([INFO_MESSAGES.SEARCH_TAKING_LONGER, 'Cancel'])('should render "%s" with at least 4.5:1 contrast', async (text) => {
        await render(<LoadingOverlay visible onTimeout={jest.fn()} />);
        await act(async () => {
            jest.advanceTimersByTime(TIMEOUT_MS);
        });

        expect(renderedTextContrast(screen.getByText(text))).toBeGreaterThanOrEqual(AA_SMALL_TEXT);
    });
});
