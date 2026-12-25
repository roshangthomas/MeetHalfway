import React, { useState } from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { AddressSearchPanel } from '../AddressSearchPanel';
import { AppError } from '../../../utils';
import { getPlacePredictions } from '../../../services/autocomplete';
import { withSafeArea } from '../../../test-utils/safeArea';
import type { PlacePrediction } from '../../../types/api';

jest.mock('@expo/vector-icons', () => jest.requireActual('../../../test-utils/vectorIcons'));
jest.mock('../../../services/autocomplete', () => ({ getPlacePredictions: jest.fn() }));
jest.mock('../../../utils/haptics', () => ({
    hapticLight: jest.fn(),
    hapticMedium: jest.fn(),
    hapticSuccess: jest.fn(),
    hapticSelection: jest.fn(),
}));

const mockGetPlacePredictions = jest.mocked(getPlacePredictions);

const DEBOUNCE_MS = 300;
const BLUE_BOTTLE: PlacePrediction = {
    place_id: 'blue-bottle',
    description: 'Blue Bottle Coffee, Webster St, Oakland, CA, USA',
    mainText: 'Blue Bottle Coffee',
    secondaryText: 'Webster St, Oakland, CA, USA',
    distanceMeters: 347,
};

interface HarnessProps {
    initialValue?: string;
    onSelectPlace?: (placeId: string, description: string, sessionToken: string) => void;
    onDone?: () => void;
}

/** Owns the value, like HomeSheet does through the participant list. */
const Harness = ({ initialValue = '', onSelectPlace = jest.fn(), onDone = jest.fn() }: HarnessProps) => {
    const [value, setValue] = useState(initialValue);
    return withSafeArea(
        <AddressSearchPanel
            name="Them"
            position={1}
            value={value}
            userLocation={{ latitude: 37.8, longitude: -122.27 }}
            onChangeText={setValue}
            onSelectPlace={onSelectPlace}
            onDone={onDone}
        />,
    );
};

const field = () => screen.getByLabelText('Address for Them');

async function type(text: string) {
    await fireEvent.changeText(field(), text);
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

describe('AddressSearchPanel', () => {
    it('should name the person and hint at what to type before anything is searched', async () => {
        await render(<Harness />);

        expect(screen.getByRole('header', { name: 'Them' })).toBeOnTheScreen();
        expect(screen.getByText('Type a street address, a business or a landmark.')).toBeOnTheScreen();
        expect(field().props.autoFocus).toBe(true);
    });

    it('should show Searching… while the typed text has no answer yet', async () => {
        mockGetPlacePredictions.mockReturnValue(new Promise(() => undefined));
        await render(<Harness />);

        await type('Blue');

        expect(screen.getByText('Searching…')).toBeOnTheScreen();
    });

    it('should list suggestions with their name, area and distance', async () => {
        mockGetPlacePredictions.mockResolvedValue([BLUE_BOTTLE]);
        await render(<Harness />);

        await type('Blue');

        expect(await screen.findByText('Blue Bottle Coffee')).toBeOnTheScreen();
        expect(screen.getByText('Webster St, Oakland, CA, USA')).toBeOnTheScreen();
        expect(screen.getByText(/^(0\.2 mi|350 m)$/)).toBeOnTheScreen();
        expect(
            screen.getByRole('button', { name: /^Blue Bottle Coffee, Webster St, Oakland, CA, USA, (0\.2 miles|350 metres) away$/ }),
        ).toBeOnTheScreen();
    });

    it('should say when nothing matches the typed text', async () => {
        mockGetPlacePredictions.mockResolvedValue([]);
        await render(<Harness />);

        await type('zzzz ');

        expect(await screen.findByText('No matches for “zzzz”')).toBeOnTheScreen();
        expect(screen.getByText('Check the spelling, or try a nearby street or landmark.')).toBeOnTheScreen();
    });

    it('should show a user-facing message when the search fails', async () => {
        mockGetPlacePredictions.mockRejectedValue(new AppError('NETWORK', 'Network error. Please check your connection.'));
        await render(<Harness />);

        await type('Blue');

        expect(await screen.findByText('Network error. Please check your connection.')).toBeOnTheScreen();
    });

    it('should report a picked suggestion with its session token', async () => {
        mockGetPlacePredictions.mockResolvedValue([BLUE_BOTTLE]);
        const onSelectPlace = jest.fn();
        await render(<Harness onSelectPlace={onSelectPlace} />);
        await type('Blue');

        await fireEvent.press(await screen.findByText('Blue Bottle Coffee'));

        const sessionToken = mockGetPlacePredictions.mock.calls[0][1].sessionToken;
        expect(onSelectPlace).toHaveBeenCalledWith(BLUE_BOTTLE.place_id, BLUE_BOTTLE.description, sessionToken);
    });

    it('should clear the text and the suggestions', async () => {
        mockGetPlacePredictions.mockResolvedValue([BLUE_BOTTLE]);
        await render(<Harness />);
        await type('Blue');
        await screen.findByText('Blue Bottle Coffee');

        await fireEvent.press(screen.getByRole('button', { name: 'Clear' }));

        expect(field()).toHaveDisplayValue('');
        expect(screen.queryByText('Blue Bottle Coffee')).toBeNull();
        expect(screen.queryByRole('button', { name: 'Clear' })).toBeNull();
    });

    it('should not search an address it was opened with', async () => {
        await render(<Harness initialValue="300 Webster St, Oakland" />);
        await act(async () => {
            jest.advanceTimersByTime(DEBOUNCE_MS);
        });

        expect(mockGetPlacePredictions).not.toHaveBeenCalled();
        expect(field()).toHaveDisplayValue('300 Webster St, Oakland');
    });

    it('should finish on Done and on the keyboard’s done key', async () => {
        const onDone = jest.fn();
        await render(<Harness onDone={onDone} />);

        await fireEvent.press(screen.getByRole('button', { name: 'Done' }));
        await fireEvent(field(), 'submitEditing');

        expect(onDone).toHaveBeenCalledTimes(2);
    });
});
