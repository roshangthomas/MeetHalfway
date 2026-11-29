import { Location } from '../types';
import { haversineDistance } from './geo';

const PRECISION = 1e5;
const ASCII_OFFSET = 63;
const CHUNK_BITS = 5;
const CHUNK_MASK = 0x1f;
const CONTINUATION_BIT = 0x20;
const DEG_TO_RAD = Math.PI / 180;

/**
 * Decodes a Google encoded polyline (Directions `overview_polyline.points`).
 * A truncated trailing coordinate is ignored rather than producing a bogus point.
 */
export function decodePolyline(encoded: string): Location[] {
    const points: Location[] = [];
    let index = 0;
    let latitude = 0;
    let longitude = 0;

    const readDelta = (): number | null => {
        let result = 0;
        let shift = 0;
        let chunk: number;
        do {
            if (index >= encoded.length) {
                return null;
            }
            chunk = encoded.charCodeAt(index++) - ASCII_OFFSET;
            result |= (chunk & CHUNK_MASK) << shift;
            shift += CHUNK_BITS;
        } while (chunk >= CONTINUATION_BIT);
        return result & 1 ? ~(result >> 1) : result >> 1;
    };

    while (index < encoded.length) {
        const latitudeDelta = readDelta();
        const longitudeDelta = readDelta();
        if (latitudeDelta === null || longitudeDelta === null) {
            break;
        }
        latitude += latitudeDelta;
        longitude += longitudeDelta;
        points.push({ latitude: latitude / PRECISION, longitude: longitude / PRECISION });
    }
    return points;
}

const segmentLength = (a: Location, b: Location): number =>
    haversineDistance(a.latitude, a.longitude, b.latitude, b.longitude);

/**
 * The point `fraction` (0–1, clamped) of the way along a path, measured by distance along it.
 * A zero-length path returns its first point.
 */
export function pointAlongPath(path: Location[], fraction: number): Location {
    const lengths = path.slice(1).map((point, i) => segmentLength(path[i], point));
    const total = lengths.reduce((sum, length) => sum + length, 0);
    if (path.length < 2 || total <= 0) {
        return path[0];
    }

    let remaining = Math.min(1, Math.max(0, fraction)) * total;
    for (let i = 0; i < lengths.length; i++) {
        if (remaining <= lengths[i] && lengths[i] > 0) {
            const ratio = remaining / lengths[i];
            const from = path[i];
            const to = path[i + 1];
            if (ratio === 0) return from;
            if (ratio === 1) return to;
            return {
                latitude: from.latitude + (to.latitude - from.latitude) * ratio,
                longitude: from.longitude + (to.longitude - from.longitude) * ratio,
            };
        }
        remaining -= lengths[i];
    }
    return path[path.length - 1];
}

/** Squared planar distance from `point` to segment a–b, with longitude scaled for latitude. */
function distanceToSegmentSquared(point: Location, a: Location, b: Location): number {
    const scale = Math.cos(point.latitude * DEG_TO_RAD);
    const ax = a.longitude * scale;
    const bx = b.longitude * scale;
    const px = point.longitude * scale;
    const dx = bx - ax;
    const dy = b.latitude - a.latitude;
    const lengthSquared = dx * dx + dy * dy;
    const t = lengthSquared === 0
        ? 0
        : Math.max(0, Math.min(1, ((px - ax) * dx + (point.latitude - a.latitude) * dy) / lengthSquared));
    const cx = ax + t * dx - px;
    const cy = a.latitude + t * dy - point.latitude;
    return cx * cx + cy * cy;
}

const samePoint = (a: Location, b: Location): boolean => a.latitude === b.latitude && a.longitude === b.longitude;

const withoutRepeats = (points: Location[]): Location[] =>
    points.filter((point, i) => i === 0 || !samePoint(point, points[i - 1]));

/**
 * Splits a path at the segment nearest `point` into two parts that both end at `point`:
 * start → point, and end → point (walked backwards).
 */
export function splitPathAt(path: Location[], point: Location): [Location[], Location[]] {
    if (path.length < 2) {
        const start = path[0];
        return start ? [[start, point], [start, point]] : [[point], [point]];
    }

    let nearestSegment = 0;
    let nearestDistance = Infinity;
    for (let i = 0; i < path.length - 1; i++) {
        const distance = distanceToSegmentSquared(point, path[i], path[i + 1]);
        if (distance < nearestDistance) {
            nearestDistance = distance;
            nearestSegment = i;
        }
    }

    return [
        withoutRepeats([...path.slice(0, nearestSegment + 1), point]),
        withoutRepeats([...path.slice(nearestSegment + 1).reverse(), point]),
    ];
}
