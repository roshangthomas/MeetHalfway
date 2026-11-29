import type MapView from 'react-native-maps';
import type { LatLng } from 'react-native-maps';
import { MAP_DELTAS } from '../../constants';

/** Space kept between the framed coordinates and the visible map edge or overlay (points). */
export const MAP_FIT_MARGIN = 48;

/** Heights/widths of UI drawn over the map edges (sheet, summary bar, progress card), in points. */
export interface MapOverlayInsets {
    top?: number;
    right?: number;
    bottom?: number;
    left?: number;
}

const isRealPosition = ({ latitude, longitude }: LatLng): boolean =>
    Number.isFinite(latitude) &&
    Number.isFinite(longitude) &&
    Math.abs(latitude) <= 90 &&
    Math.abs(longitude) <= 180;

/** A single point has no extent, so frame a default-sized area centred on it. */
const surroundingArea = ({ latitude, longitude }: LatLng): LatLng[] => [
    { latitude: latitude - MAP_DELTAS.LATITUDE / 2, longitude: longitude - MAP_DELTAS.LONGITUDE / 2 },
    { latitude: latitude + MAP_DELTAS.LATITUDE / 2, longitude: longitude + MAP_DELTAS.LONGITUDE / 2 },
];

const padding = (inset: number | undefined): number => Math.round(inset ?? 0) + MAP_FIT_MARGIN;

/**
 * Moves the map so every coordinate is visible in the area not covered by overlays.
 * Coordinates that are not real positions are skipped. Returns false (and does
 * nothing) when the map is not mounted or nothing is left to frame.
 */
export function fitMapToCoordinates(
    map: Pick<MapView, 'fitToCoordinates'> | null,
    coordinates: readonly LatLng[],
    insets: MapOverlayInsets = {},
    options: { animated?: boolean } = {},
): boolean {
    const points = coordinates.filter(isRealPosition);
    if (!map || points.length === 0) {
        return false;
    }

    map.fitToCoordinates(points.length === 1 ? surroundingArea(points[0]) : points, {
        edgePadding: {
            top: padding(insets.top),
            right: padding(insets.right),
            bottom: padding(insets.bottom),
            left: padding(insets.left),
        },
        animated: options.animated ?? true,
    });
    return true;
}
