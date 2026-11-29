import React from 'react';
import { AccessibilityInfo } from 'react-native';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { INFO_MESSAGES } from '../../../constants';
import { withSafeArea } from '../../../test-utils/safeArea';
import {
    INITIAL_SEARCH_PROGRESS,
    searchProgressReducer,
    type SearchProgressEvent,
    type SearchProgressState,
} from '../../../utils/searchProgress';
import { SEARCH_TAKING_LONGER_MS, SearchProgressOverlay } from '../SearchProgressOverlay';

jest.mock('@expo/vector-icons', () => jest.requireActual('../../../test-utils/vectorIcons'));

const MIDDLE = { latitude: 37.78, longitude: -122.34 };

const progressAfter = (...events: SearchProgressEvent[]): SearchProgressState =>
    events.reduce(searchProgressReducer, INITIAL_SEARCH_PROGRESS);

const MID_SEARCH = progressAfter(
    { step: 'route', totalDurationMinutes: 31, routeSegments: [] },
    { step: 'midpoint', searchCenter: MIDDLE, areaName: 'Rincon Hill' },
    { step: 'travelTimes', completed: 12, total: 20 },
);

const renderOverlay = (progress: SearchProgressState, onCancel = jest.fn()) =>
    render(
        withSafeArea(
            <SearchProgressOverlay
                progress={progress}
                subtitle="2145 Mission St and Lake Merritt, by car"
                onCancel={onCancel}
            />,
        ),
    );

describe('SearchProgressOverlay', () => {
    beforeEach(() => {
        jest.useFakeTimers();
        jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(false);
    });

    afterEach(() => {
        jest.useRealTimers();
        jest.restoreAllMocks();
    });

    it('should title the card and say who is searching and how', async () => {
        await renderOverlay(MID_SEARCH);

        expect(screen.getByText('Finding the middle')).toBeTruthy();
        expect(screen.getByText('2145 Mission St and Lake Merritt, by car')).toBeTruthy();
    });

    it('should show each step with the value the search reported', async () => {
        await renderOverlay(MID_SEARCH);

        expect(screen.getByText('31 min')).toBeTruthy();
        expect(screen.getByText('Rincon Hill')).toBeTruthy();
        expect(screen.getByText('12 of 20')).toBeTruthy();
    });

    it('should read each step’s status to screen readers', async () => {
        await renderOverlay(MID_SEARCH);

        expect(screen.getByLabelText('Route between you, done, 31 min')).toBeTruthy();
        expect(screen.getByLabelText('Halfway point, done, Rincon Hill')).toBeTruthy();
        expect(screen.getByLabelText('Checking travel times, in progress, 12 of 20')).toBeTruthy();
    });

    it('should mark finished steps with a check and the running step with a spinner', async () => {
        await renderOverlay(MID_SEARCH);

        expect(screen.getAllByTestId('step-done')).toHaveLength(2);
        expect(screen.getAllByTestId('step-active')).toHaveLength(1);
    });

    it('should show steps that have not started as waiting', async () => {
        await renderOverlay(INITIAL_SEARCH_PROGRESS);

        expect(screen.getAllByTestId('step-pending')).toHaveLength(2);
        expect(screen.getByLabelText('Halfway point, not started')).toBeTruthy();
    });

    it('should report the progress fraction on the progress bar', async () => {
        await renderOverlay(MID_SEARCH);

        expect(screen.getByRole('progressbar').props.accessibilityValue).toEqual({
            min: 0,
            max: 100,
            now: Math.round(MID_SEARCH.progress * 100),
        });
    });

    it('should cancel when Cancel is pressed', async () => {
        const onCancel = jest.fn();
        await renderOverlay(MID_SEARCH, onCancel);

        await fireEvent.press(screen.getByRole('button', { name: 'Cancel search' }));

        expect(onCancel).toHaveBeenCalledTimes(1);
    });

    it('should say the search is taking longer after 30 seconds and still offer Cancel', async () => {
        await renderOverlay(MID_SEARCH);
        expect(screen.queryByText(INFO_MESSAGES.SEARCH_TAKING_LONGER)).toBeNull();

        await act(async () => {
            jest.advanceTimersByTime(SEARCH_TAKING_LONGER_MS);
        });

        expect(screen.getByText(INFO_MESSAGES.SEARCH_TAKING_LONGER)).toBeTruthy();
        expect(screen.getByRole('button', { name: 'Cancel search' })).toBeTruthy();
    });
});
