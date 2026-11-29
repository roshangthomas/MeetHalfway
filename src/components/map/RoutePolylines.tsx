import React from 'react';
import { Polyline, type LatLng } from 'react-native-maps';
import { participantColor, ROUTE_LINE_WIDTH } from './mapMarkerStyles';

export interface RoutePolylinesProps {
    /** One route per participant (same order, index 0 = the user), each ending at the midpoint. */
    routeSegments: LatLng[][];
}

/** Draws each participant's route to the midpoint in that participant's colour. */
export const RoutePolylines = React.memo(function RoutePolylines({ routeSegments }: RoutePolylinesProps) {
    return (
        <>
            {routeSegments.map((segment, participantIndex) =>
                segment.length < 2 ? null : (
                    <Polyline
                        // Segments are positional: index i is always participant i.
                        key={participantIndex}
                        testID={`route-line-${participantIndex}`}
                        coordinates={segment}
                        strokeColor={participantColor(participantIndex)}
                        strokeWidth={ROUTE_LINE_WIDTH}
                        lineCap="round"
                        lineJoin="round"
                        tappable={false}
                    />
                ),
            )}
        </>
    );
});
