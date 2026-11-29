import React from 'react';
import { AccessibilityInfo, StyleSheet } from 'react-native';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { COLORS, PARTICIPANT_COLORS } from '../../../constants';
import { MARKER_SETTLE_MS, ROUTE_LINE_WIDTH } from '../mapMarkerStyles';
import { MidpointMarker } from '../MidpointMarker';
import { ParticipantMarker } from '../ParticipantMarker';
import { ResultPin } from '../ResultPin';
import { RoutePolylines } from '../RoutePolylines';

const SPOT = { latitude: 37.76, longitude: -122.42 };
const OTHER_SPOT = { latitude: 37.8, longitude: -122.26 };
const MIDDLE = { latitude: 37.78, longitude: -122.34 };

const styleOf = (element: { props: { style?: unknown } }) => StyleSheet.flatten(element.props.style as never);

const settleMarkers = async () => {
    await act(async () => {
        jest.advanceTimersByTime(MARKER_SETTLE_MS);
    });
};

beforeEach(() => {
    jest.useFakeTimers();
    jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(false);
});

afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
});

describe('ParticipantMarker', () => {
    it('should place a labelled marker centred on the coordinate', async () => {
        await render(<ParticipantMarker coordinate={SPOT} colorIndex={0} accessibilityLabel="You" />);

        const marker = screen.getByLabelText('You');
        expect(marker.props.coordinate).toEqual(SPOT);
        expect(marker.props.anchor).toEqual({ x: 0.5, y: 0.5 });
    });

    it('should fill the dot with the participant colour', async () => {
        await render(<ParticipantMarker coordinate={SPOT} colorIndex={1} accessibilityLabel="Them" />);

        expect(styleOf(screen.getByTestId('participant-dot')).backgroundColor).toBe(PARTICIPANT_COLORS[1]);
    });

    it('should not pulse unless asked to', async () => {
        await render(<ParticipantMarker coordinate={SPOT} colorIndex={0} accessibilityLabel="You" />);

        expect(screen.queryByTestId('pulse-ring')).toBeNull();
    });

    it('should show a pulse ring and keep redrawing while pulsing', async () => {
        await render(<ParticipantMarker coordinate={SPOT} colorIndex={0} accessibilityLabel="You" isPulsing />);
        await settleMarkers();

        expect(screen.getByTestId('pulse-ring')).toBeTruthy();
        expect(screen.getByLabelText('You').props.tracksViewChanges).toBe(true);
    });

    it('should not pulse when the system asks for reduced motion', async () => {
        jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);

        await render(<ParticipantMarker coordinate={SPOT} colorIndex={0} accessibilityLabel="You" isPulsing />);
        await settleMarkers();

        expect(screen.queryByTestId('pulse-ring')).toBeNull();
        expect(screen.getByLabelText('You').props.tracksViewChanges).toBe(false);
    });

    it('should stop redrawing a static marker once it has settled', async () => {
        await render(<ParticipantMarker coordinate={SPOT} colorIndex={0} accessibilityLabel="You" />);
        expect(screen.getByLabelText('You').props.tracksViewChanges).toBe(true);

        await settleMarkers();

        expect(screen.getByLabelText('You').props.tracksViewChanges).toBe(false);
    });
});

describe('MidpointMarker', () => {
    it('should place a labelled marker centred on the midpoint', async () => {
        await render(<MidpointMarker coordinate={MIDDLE} accessibilityLabel="Halfway point" />);

        const marker = screen.getByLabelText('Halfway point');
        expect(marker.props.coordinate).toEqual(MIDDLE);
        expect(marker.props.anchor).toEqual({ x: 0.5, y: 0.5 });
    });

    it('should show a pulse ring while pulsing', async () => {
        await render(<MidpointMarker coordinate={MIDDLE} accessibilityLabel="Halfway point" isPulsing />);

        expect(screen.getByTestId('pulse-ring')).toBeTruthy();
    });
});

describe('ResultPin', () => {
    const renderPin = (props: Partial<React.ComponentProps<typeof ResultPin>> = {}) =>
        render(
            <ResultPin
                id="place-1"
                coordinate={SPOT}
                rank={1}
                isSelected={false}
                accessibilityLabel="1. The Craft Bar"
                {...props}
            />,
        );

    it('should show its rank', async () => {
        await renderPin({ rank: 3 });

        expect(screen.getByText('3')).toBeTruthy();
    });

    it('should be a white pin with dark text when not selected', async () => {
        await renderPin();

        expect(styleOf(screen.getByTestId('result-pin')).backgroundColor).toBe(COLORS.WHITE);
        expect(styleOf(screen.getByText('1')).color).toBe(COLORS.TEXT);
        expect(screen.getByLabelText('1. The Craft Bar').props.accessibilityState).toEqual({ selected: false });
    });

    it('should be a blue pin with white text and report selection when selected', async () => {
        await renderPin({ isSelected: true });

        expect(styleOf(screen.getByTestId('result-pin')).backgroundColor).toBe(COLORS.PRIMARY_STRONG);
        expect(styleOf(screen.getByText('1')).color).toBe(COLORS.WHITE);
        expect(screen.getByLabelText('1. The Craft Bar').props.accessibilityState).toEqual({ selected: true });
    });

    it('should draw the selected pin above the others', async () => {
        const { rerender } = await renderPin();
        const unselectedZ = screen.getByLabelText('1. The Craft Bar').props.zIndex;

        await rerender(
            <ResultPin id="place-1" coordinate={SPOT} rank={1} isSelected accessibilityLabel="1. The Craft Bar" />,
        );

        expect(screen.getByLabelText('1. The Craft Bar').props.zIndex).toBeGreaterThan(unselectedZ);
    });

    it('should report its id when pressed', async () => {
        const onPress = jest.fn();
        await renderPin({ onPress });

        await fireEvent.press(screen.getByLabelText('1. The Craft Bar'));

        expect(onPress).toHaveBeenCalledWith('place-1');
    });

    it('should be announced as a button', async () => {
        await renderPin({ onPress: jest.fn() });

        expect(screen.getByLabelText('1. The Craft Bar').props.accessibilityRole).toBe('button');
    });

    it('should redraw when its selection changes', async () => {
        const { rerender } = await renderPin();
        await settleMarkers();
        expect(screen.getByLabelText('1. The Craft Bar').props.tracksViewChanges).toBe(false);

        await rerender(
            <ResultPin id="place-1" coordinate={SPOT} rank={1} isSelected accessibilityLabel="1. The Craft Bar" />,
        );

        expect(screen.getByLabelText('1. The Craft Bar').props.tracksViewChanges).toBe(true);
    });
});

describe('RoutePolylines', () => {
    it('should draw one round-capped line per participant in their colour', async () => {
        await render(
            <RoutePolylines
                routeSegments={[
                    [SPOT, MIDDLE],
                    [OTHER_SPOT, MIDDLE],
                ]}
            />,
        );

        const lines = screen.getAllByTestId(/^route-line-/);
        expect(lines.map((line) => line.props.strokeColor)).toEqual([PARTICIPANT_COLORS[0], PARTICIPANT_COLORS[1]]);
        expect(lines.map((line) => line.props.coordinates)).toEqual([
            [SPOT, MIDDLE],
            [OTHER_SPOT, MIDDLE],
        ]);
        lines.forEach((line) => {
            expect(line.props.strokeWidth).toBe(ROUTE_LINE_WIDTH);
            expect(line.props.lineCap).toBe('round');
            expect(line.props.lineJoin).toBe('round');
        });
    });

    it('should skip segments too short to draw while keeping colours aligned to participants', async () => {
        await render(<RoutePolylines routeSegments={[[SPOT], [OTHER_SPOT, MIDDLE]]} />);

        const lines = screen.getAllByTestId(/^route-line-/);
        expect(lines).toHaveLength(1);
        expect(lines[0].props.strokeColor).toBe(PARTICIPANT_COLORS[1]);
    });
});
