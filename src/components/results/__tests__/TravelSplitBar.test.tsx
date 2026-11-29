import React from 'react';
import { StyleSheet } from 'react-native';
import { render, screen } from '@testing-library/react-native';
import { COLORS, PARTICIPANT_COLORS, PARTICIPANT_TEXT_COLORS } from '../../../constants';
import { TravelSplitBar } from '../TravelSplitBar';

const travel = (...minutes: (number | null)[]) => minutes.map((value) => ({ minutes: value }));

const styleOf = (element: { props: { style?: unknown } }) => StyleSheet.flatten(element.props.style as never);
const segments = () => screen.getAllByTestId(/^split-segment-/);

describe('TravelSplitBar', () => {
    describe('with two people', () => {
        it('should show both times either side of the gap on one line', async () => {
            await render(<TravelSplitBar travel={travel(14, 16)} />);

            expect(screen.getByText('You 14 min')).toBeTruthy();
            expect(screen.getByText('2 min apart')).toBeTruthy();
            expect(screen.getByText('Them 16 min')).toBeTruthy();
            expect(screen.getByTestId('split-labels').children).toHaveLength(3);
        });

        it('should colour each segment and label by participant and size segments by minutes', async () => {
            await render(<TravelSplitBar travel={travel(14, 16)} />);

            expect(segments().map((segment) => styleOf(segment).backgroundColor)).toEqual([
                PARTICIPANT_COLORS[0],
                PARTICIPANT_COLORS[1],
            ]);
            expect(segments().map((segment) => styleOf(segment).flex)).toEqual([14, 16]);
            expect(styleOf(screen.getByText('You 14 min')).color).toBe(PARTICIPANT_TEXT_COLORS[0]);
            expect(styleOf(screen.getByText('Them 16 min')).color).toBe(PARTICIPANT_TEXT_COLORS[1]);
        });

        it('should show a fair gap in the success text colour', async () => {
            await render(<TravelSplitBar travel={travel(15, 15)} />);

            expect(styleOf(screen.getByText('Even split')).color).toBe(COLORS.SUCCESS_TEXT);
        });

        it('should show an uneven gap in the secondary text colour', async () => {
            await render(<TravelSplitBar travel={travel(12, 19)} />);

            expect(styleOf(screen.getByText('7 min apart')).color).toBe(COLORS.TEXT_SECONDARY_ON_TINT);
        });
    });

    describe('with four people', () => {
        it('should give everyone a segment and a time, with the gap on its own line', async () => {
            await render(<TravelSplitBar travel={travel(14, 16, 21, 18)} />);

            expect(segments().map((segment) => styleOf(segment).backgroundColor)).toEqual(PARTICIPANT_COLORS.slice(0, 4));
            ['You 14 min', '16 min', '21 min', '18 min'].forEach((label, index) => {
                expect(styleOf(screen.getByText(label)).color).toBe(PARTICIPANT_TEXT_COLORS[index]);
            });
            expect(screen.getByTestId('split-labels').children).toHaveLength(4);
            expect(screen.getByText('7 min apart')).toBeTruthy();
        });

        it('should read every person and the gap to screen readers', async () => {
            await render(<TravelSplitBar travel={travel(14, 16, 21, 18)} />);

            expect(
                screen.getByLabelText(
                    'You, 14 minutes. Person 2, 16 minutes. Person 3, 21 minutes. Person 4, 18 minutes. 7 minutes apart',
                ),
            ).toBeTruthy();
        });
    });

    describe('with an unknown travel time', () => {
        it('should grey out that segment, dash its time and leave out the gap', async () => {
            await render(<TravelSplitBar travel={travel(14, null)} />);

            expect(styleOf(segments()[1]).backgroundColor).toBe(COLORS.GRAY_LIGHT);
            expect(screen.getByText('Them —')).toBeTruthy();
            expect(screen.queryByText(/apart|Even split/)).toBeNull();
        });

        it('should dash an unknown time in a group', async () => {
            await render(<TravelSplitBar travel={travel(14, null, 18)} />);

            expect(screen.getByText('—')).toBeTruthy();
            expect(screen.queryByText(/apart|Even split/)).toBeNull();
        });
    });
});
