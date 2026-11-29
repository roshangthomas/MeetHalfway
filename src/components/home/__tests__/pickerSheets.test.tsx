import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { CategorySheet } from '../CategorySheet';
import { TravelModeSheet } from '../TravelModeSheet';
import { withSafeArea } from '../../../test-utils/safeArea';

jest.mock('@expo/vector-icons', () => jest.requireActual('../../../test-utils/vectorIcons'));

describe('TravelModeSheet', () => {
    it('should offer every travel mode as a radio choice with the current one checked', async () => {
        await render(withSafeArea(<TravelModeSheet selectedMode="walking" onSelect={jest.fn()} />));

        ['Drive', 'Walk', 'Bike', 'Transit'].forEach((label) => {
            expect(screen.getByRole('radio', { name: label })).toBeTruthy();
        });
        expect(screen.getByRole('radio', { name: 'Walk' }).props.accessibilityState).toEqual({ checked: true });
        expect(screen.getByRole('radio', { name: 'Drive' }).props.accessibilityState).toEqual({ checked: false });
    });

    it('should report the chosen mode', async () => {
        const onSelect = jest.fn();
        await render(withSafeArea(<TravelModeSheet selectedMode="driving" onSelect={onSelect} />));

        await fireEvent.press(screen.getByRole('radio', { name: 'Transit' }));

        expect(onSelect).toHaveBeenCalledWith('transit');
    });
});

describe('CategorySheet', () => {
    it('should offer every place type as a checkbox with the selected ones checked', async () => {
        await render(withSafeArea(<CategorySheet selected={['restaurant', 'bar']} onChange={jest.fn()} />));

        expect(screen.getByRole('checkbox', { name: 'Restaurants' }).props.accessibilityState).toEqual({ checked: true });
        expect(screen.getByRole('checkbox', { name: 'Bars' }).props.accessibilityState).toEqual({ checked: true });
        expect(screen.getByRole('checkbox', { name: 'Parks' }).props.accessibilityState).toEqual({ checked: false });
    });

    it('should add a place type', async () => {
        const onChange = jest.fn();
        await render(withSafeArea(<CategorySheet selected={['restaurant']} onChange={onChange} />));

        await fireEvent.press(screen.getByRole('checkbox', { name: 'Parks' }));

        expect(onChange).toHaveBeenCalledWith(['restaurant', 'park']);
    });

    it('should remove a place type while others stay selected', async () => {
        const onChange = jest.fn();
        await render(withSafeArea(<CategorySheet selected={['restaurant', 'bar']} onChange={onChange} />));

        await fireEvent.press(screen.getByRole('checkbox', { name: 'Restaurants' }));

        expect(onChange).toHaveBeenCalledWith(['bar']);
    });

    it('should refuse to deselect the last place type and say why', async () => {
        const onChange = jest.fn();
        await render(withSafeArea(<CategorySheet selected={['cafe']} onChange={onChange} />));

        const lastChoice = screen.getByRole('checkbox', { name: 'Coffee Shops' });
        await fireEvent.press(lastChoice);

        expect(onChange).not.toHaveBeenCalled();
        expect(lastChoice.props.accessibilityHint).toBe('At least one type of place stays selected');
    });
});
