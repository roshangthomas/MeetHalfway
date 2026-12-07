import React, { useState } from 'react';
import { StyleSheet } from 'react-native';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { LocationInput } from '../LocationInput';
import { COLORS } from '../../constants';
import { getPlacePredictions } from '../../services/autocomplete';
import type { PlacePrediction } from '../../types/api';
import type { Location } from '../../types';

jest.mock('@expo/vector-icons', () => jest.requireActual('../../test-utils/vectorIcons'));
jest.mock('../../services/autocomplete', () => ({ getPlacePredictions: jest.fn() }));

const mockGetPlacePredictions = jest.mocked(getPlacePredictions);

const DEBOUNCE_MS = 300;
const HOME: Location = { latitude: 40.7128, longitude: -74.006 };
const MAIN_STREET: PlacePrediction = {
    place_id: 'main-street',
    description: 'Main Street, Springfield',
    mainText: 'Main Street',
    secondaryText: 'Springfield',
    distanceMeters: null,
};
const MAIN_SQUARE: PlacePrediction = {
    place_id: 'main-square',
    description: 'Main Square, Springfield',
    mainText: 'Main Square',
    secondaryText: 'Springfield',
    distanceMeters: null,
};

function deferred<T>() {
    let resolve: (value: T) => void = () => undefined;
    const promise = new Promise<T>((res) => {
        resolve = res;
    });
    return { promise, resolve };
}

interface HarnessProps {
    initialValue?: string;
    userLocation?: Location | null;
    onPlaceSelected?: (placeId: string, description: string) => void;
}

/** A parent that owns the value, like HomeScreen and ChangeLocation do. */
const Harness = ({ initialValue = '', userLocation = HOME, onPlaceSelected }: HarnessProps) => {
    const [value, setValue] = useState(initialValue);
    return (
        <LocationInput
            value={value}
            onChangeText={setValue}
            onPlaceSelected={onPlaceSelected}
            placeholder="Enter location..."
            userLocation={userLocation}
        />
    );
};

const input = () => screen.getByPlaceholderText('Enter location...');

async function typeAndWaitForDebounce(text: string) {
    await fireEvent.changeText(input(), text);
    await act(async () => {
        jest.advanceTimersByTime(DEBOUNCE_MS);
    });
}

async function settle() {
    await act(async () => {
        jest.advanceTimersByTime(DEBOUNCE_MS);
    });
}

beforeEach(() => {
    jest.useFakeTimers();
    mockGetPlacePredictions.mockReset();
});

afterEach(() => {
    jest.useRealTimers();
});

describe('LocationInput', () => {
    it('should show predictions for text the user typed', async () => {
        mockGetPlacePredictions.mockResolvedValue([MAIN_STREET]);
        await render(<Harness />);

        await typeAndWaitForDebounce('Main');

        expect(await screen.findByText(MAIN_STREET.mainText)).toBeOnTheScreen();
        expect(screen.getByText(MAIN_STREET.secondaryText ?? '')).toBeOnTheScreen();
        expect(mockGetPlacePredictions).toHaveBeenCalledTimes(1);
        expect(mockGetPlacePredictions.mock.calls[0][0]).toBe('Main');
    });

    it('should report the selected place and close the dropdown', async () => {
        mockGetPlacePredictions.mockResolvedValue([MAIN_STREET]);
        const onPlaceSelected = jest.fn();
        await render(<Harness onPlaceSelected={onPlaceSelected} />);
        await typeAndWaitForDebounce('Main');

        await fireEvent.press(await screen.findByText(MAIN_STREET.mainText));
        await settle();

        expect(onPlaceSelected).toHaveBeenCalledTimes(1);
        expect(onPlaceSelected.mock.calls[0].slice(0, 2)).toEqual([MAIN_STREET.place_id, MAIN_STREET.description]);
        expect(input()).toHaveDisplayValue(MAIN_STREET.description);
        expect(screen.queryByText(MAIN_STREET.mainText)).toBeNull();
        expect(mockGetPlacePredictions).toHaveBeenCalledTimes(1);
    });

    it('should not show predictions from a response that resolves after a selection', async () => {
        mockGetPlacePredictions.mockResolvedValueOnce([MAIN_STREET]);
        const lateResponse = deferred<PlacePrediction[]>();
        mockGetPlacePredictions.mockReturnValueOnce(lateResponse.promise);
        const { rerender } = await render(<Harness />);
        await typeAndWaitForDebounce('Main');
        await screen.findByText(MAIN_STREET.mainText);

        await typeAndWaitForDebounce('Main S');
        await fireEvent.press(screen.getByText(MAIN_STREET.mainText));
        await act(async () => lateResponse.resolve([MAIN_SQUARE]));
        await settle();
        await rerender(<Harness />);

        expect(screen.queryByText(MAIN_SQUARE.mainText)).toBeNull();
    });

    it('should not show predictions from a response that resolves after the text was cleared', async () => {
        const lateResponse = deferred<PlacePrediction[]>();
        mockGetPlacePredictions.mockReturnValueOnce(lateResponse.promise);
        await render(<Harness />);
        await typeAndWaitForDebounce('Main');

        await fireEvent.changeText(input(), '');
        await act(async () => lateResponse.resolve([MAIN_SQUARE]));

        expect(screen.queryByText(MAIN_SQUARE.mainText)).toBeNull();
        await settle();
        expect(screen.queryByText(MAIN_SQUARE.mainText)).toBeNull();
    });

    it('should not refetch predictions when userLocation changes', async () => {
        mockGetPlacePredictions.mockResolvedValue([MAIN_STREET]);
        const { rerender } = await render(<Harness userLocation={HOME} />);
        await typeAndWaitForDebounce('Main');
        await screen.findByText(MAIN_STREET.mainText);

        await rerender(<Harness userLocation={{ latitude: 40.75, longitude: -73.99 }} />);
        await settle();

        expect(mockGetPlacePredictions).toHaveBeenCalledTimes(1);
    });

    it('should not fetch or open the dropdown when the value arrives through props', async () => {
        mockGetPlacePredictions.mockResolvedValue([MAIN_STREET]);
        await render(<Harness initialValue="123 Main Street" />);
        await settle();

        expect(mockGetPlacePredictions).not.toHaveBeenCalled();
        expect(screen.queryByText(MAIN_STREET.mainText)).toBeNull();
    });

    it('should not fetch when a reused row receives another participant value', async () => {
        mockGetPlacePredictions.mockResolvedValue([MAIN_STREET]);
        const onChangeText = jest.fn();
        const { rerender } = await render(
            <LocationInput value="" onChangeText={onChangeText} placeholder="Enter location..." userLocation={HOME} />
        );

        await rerender(
            <LocationInput value="456 Oak Avenue" onChangeText={onChangeText} placeholder="Enter location..." userLocation={HOME} />
        );
        await settle();

        expect(mockGetPlacePredictions).not.toHaveBeenCalled();
    });

    it('should label the field for screen readers when given a label', async () => {
        await render(
            <LocationInput value="" onChangeText={jest.fn()} placeholder="Enter location..." accessibilityLabel="Them, location" />,
        );

        expect(screen.getByLabelText('Them, location')).toBe(input());
    });

    it('should close the dropdown when the field loses focus', async () => {
        mockGetPlacePredictions.mockResolvedValue([MAIN_STREET]);
        await render(<Harness />);
        await typeAndWaitForDebounce('Main');
        await screen.findByText(MAIN_STREET.mainText);

        await fireEvent(input(), 'blur');
        await settle();

        expect(screen.queryByText(MAIN_STREET.mainText)).toBeNull();
    });

    it('should draw its field filled', async () => {
        await render(<LocationInput value="" onChangeText={jest.fn()} placeholder="Enter location..." />);

        expect(StyleSheet.flatten(input().props.style).backgroundColor).toBe(COLORS.BACKGROUND);
    });
});
