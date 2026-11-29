import React from 'react';
import { AccessibilityInfo, View } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { fireEvent, render, screen, userEvent } from '@testing-library/react-native';
import { ManualLocationForm } from '../ManualLocationForm';
import { LocationErrorText } from '../LocationErrorText';
import { useLocationRequest } from '../../../hooks/useLocationRequest';
import { resolveLocation } from '../../../services/geocoding';
import { ERROR_MESSAGES, LOCATION_COPY } from '../../../constants';
import { logger } from '../../../utils/logger';
import type { Location } from '../../../types';

jest.mock('@expo/vector-icons', () => jest.requireActual('../../../test-utils/vectorIcons'));
jest.mock('../../../services/geocoding', () => ({ resolveLocation: jest.fn() }));
jest.mock('../../LocationInput', () => {
    const {
        Pressable: MockPressable,
        Text: MockText,
        TextInput: MockTextInput,
        View: MockView,
    } = jest.requireActual<typeof import('react-native')>('react-native');
    return {
        // A text field, plus a button that picks a prediction the way the real dropdown does.
        LocationInput: ({
            value,
            onChangeText,
            onPlaceSelected,
        }: {
            value: string | null;
            onChangeText: (text: string) => void;
            onPlaceSelected?: (placeId: string, description: string, sessionToken: string) => void;
        }) => (
            <MockView>
                <MockTextInput accessibilityLabel="Your location" value={value ?? ''} onChangeText={onChangeText} />
                <MockPressable onPress={() => onPlaceSelected?.('place-1', 'Berkeley, CA', 'token-1')}>
                    <MockText>Pick Berkeley</MockText>
                </MockPressable>
            </MockView>
        ),
    };
});

const mockResolveLocation = jest.mocked(resolveLocation);
const announce = jest.mocked(AccessibilityInfo.announceForAccessibilityWithOptions);
const RESOLVED: Location = { latitude: 37.87, longitude: -122.27 };

type FormStackParamList = { Form: undefined };
const Stack = createNativeStackNavigator<FormStackParamList>();

interface HarnessProps {
    onResolved: (location: Location, address: string) => void;
    initialAddress?: string;
}

/** A screen's use of the form: one request state shared by the form and the error text below it. */
function FormScreen({ onResolved, initialAddress }: HarnessProps) {
    const request = useLocationRequest();
    return (
        <View>
            <ManualLocationForm
                request={request}
                initialAddress={initialAddress}
                onResolved={onResolved}
                title={LOCATION_COPY.YOUR_LOCATION_LABEL}
                submitLabel={LOCATION_COPY.SET_MY_LOCATION}
            />
            <LocationErrorText message={request.error} />
        </View>
    );
}

async function renderForm(props: Partial<HarnessProps> = {}) {
    const onResolved = props.onResolved ?? jest.fn();
    await render(
        <NavigationContainer>
            <Stack.Navigator>
                <Stack.Screen name="Form">
                    {() => <FormScreen onResolved={onResolved} initialAddress={props.initialAddress} />}
                </Stack.Screen>
            </Stack.Navigator>
        </NavigationContainer>
    );
    return { onResolved };
}

const field = () => screen.getByLabelText('Your location');
const submitButton = () => screen.getByRole('button', { name: LOCATION_COPY.SET_MY_LOCATION });

beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(logger, 'error').mockImplementation(() => undefined);
});

describe('ManualLocationForm', () => {
    it('should prefill the field with the initial address', async () => {
        await renderForm({ initialAddress: '1 Main St' });

        expect(field()).toHaveDisplayValue('1 Main St');
    });

    it('should look up the typed address and hand back the location with that address', async () => {
        mockResolveLocation.mockResolvedValueOnce(RESOLVED);
        const { onResolved } = await renderForm();
        await fireEvent.changeText(field(), '1 Main St');

        await fireEvent.press(submitButton());

        expect(mockResolveLocation).toHaveBeenCalledWith('1 Main St', null, null);
        expect(onResolved).toHaveBeenCalledWith(RESOLVED, '1 Main St');
    });

    it("should send a picked prediction's place id and session token with the lookup", async () => {
        mockResolveLocation.mockResolvedValueOnce(RESOLVED);
        const { onResolved } = await renderForm();
        await fireEvent.press(screen.getByText('Pick Berkeley'));

        await fireEvent.press(submitButton());

        expect(mockResolveLocation).toHaveBeenCalledWith('Berkeley, CA', 'place-1', 'token-1');
        expect(onResolved).toHaveBeenCalledWith(RESOLVED, 'Berkeley, CA');
    });

    it('should end the autocomplete session once a lookup has used its token', async () => {
        mockResolveLocation.mockResolvedValue(RESOLVED);
        await renderForm();
        await fireEvent.press(screen.getByText('Pick Berkeley'));
        await fireEvent.press(submitButton());

        await fireEvent.press(submitButton());

        expect(mockResolveLocation).toHaveBeenLastCalledWith('Berkeley, CA', 'place-1', null);
    });

    it('should forget the picked place when the text is edited afterwards', async () => {
        mockResolveLocation.mockResolvedValueOnce(RESOLVED);
        await renderForm();
        await fireEvent.press(screen.getByText('Pick Berkeley'));
        await fireEvent.changeText(field(), 'Berkeley, CA 94704');

        await fireEvent.press(submitButton());

        expect(mockResolveLocation).toHaveBeenCalledWith('Berkeley, CA 94704', null, 'token-1');
    });

    it('should keep the submit button disabled until an address is entered', async () => {
        await renderForm();

        expect(submitButton()).toBeDisabled();
        await fireEvent.changeText(field(), '1 Main St');
        expect(submitButton()).toBeEnabled();
    });

    it('should ask for an address instead of looking up a blank one', async () => {
        await renderForm();
        await fireEvent.changeText(field(), '   ');

        await fireEvent.press(submitButton());

        expect(await screen.findByText(ERROR_MESSAGES.ENTER_YOUR_LOCATION)).toBeOnTheScreen();
        expect(mockResolveLocation).not.toHaveBeenCalled();
    });

    it('should show a failed lookup as an announced alert with a user-facing message', async () => {
        mockResolveLocation.mockRejectedValueOnce(new Error('Request failed with status code 403'));
        const { onResolved } = await renderForm();
        await fireEvent.changeText(field(), '1 Main St');

        await fireEvent.press(submitButton());

        const alert = await screen.findByRole('alert');
        expect(alert).toHaveTextContent(ERROR_MESSAGES.GEOCODING_FAILED);
        expect(alert).toHaveProp('accessibilityLiveRegion', 'polite');
        expect(announce).toHaveBeenCalledWith(ERROR_MESSAGES.GEOCODING_FAILED, { queue: true });
        expect(screen.queryByText(/403/)).toBeNull();
        expect(onResolved).not.toHaveBeenCalled();
    });

    it('should clear the previous error when a new lookup starts', async () => {
        mockResolveLocation.mockRejectedValueOnce(new Error('offline')).mockReturnValueOnce(new Promise(() => undefined));
        await renderForm();
        await fireEvent.changeText(field(), '1 Main St');
        await fireEvent.press(submitButton());
        await screen.findByRole('alert');

        // userEvent does not wait for the async handler, so the second lookup stays in flight.
        await userEvent.setup().press(submitButton());

        expect(screen.queryByRole('alert')).toBeNull();
    });
});
