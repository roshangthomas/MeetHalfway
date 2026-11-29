import { decodePolyline, pointAlongPath, splitPathAt } from '../polyline';

describe('decodePolyline', () => {
    it("should decode Google's documented example", () => {
        const points = decodePolyline('_p~iF~ps|U_ulLnnqC_mqNvxq`@');
        expect(points).toHaveLength(3);
        expect(points[0].latitude).toBeCloseTo(38.5, 5);
        expect(points[0].longitude).toBeCloseTo(-120.2, 5);
        expect(points[1].latitude).toBeCloseTo(40.7, 5);
        expect(points[1].longitude).toBeCloseTo(-120.95, 5);
        expect(points[2].latitude).toBeCloseTo(43.252, 5);
        expect(points[2].longitude).toBeCloseTo(-126.453, 5);
    });

    it('should return no points for an empty string', () => {
        expect(decodePolyline('')).toEqual([]);
    });

    it('should ignore a truncated trailing value', () => {
        expect(decodePolyline('_p~iF~ps|U_ulL')).toHaveLength(1);
    });
});

describe('pointAlongPath', () => {
    // On the equator, distance is proportional to the longitude difference.
    const path = [
        { latitude: 0, longitude: 0 },
        { latitude: 0, longitude: 1 },
        { latitude: 0, longitude: 3 },
    ];

    it('should place the point by distance along the path', () => {
        const point = pointAlongPath(path, 0.5);
        expect(point.latitude).toBeCloseTo(0, 10);
        expect(point.longitude).toBeCloseTo(1.5, 10);
    });

    it('should return the ends for fractions 0 and 1, clamping beyond', () => {
        expect(pointAlongPath(path, 0)).toEqual(path[0]);
        expect(pointAlongPath(path, 1)).toEqual(path[2]);
        expect(pointAlongPath(path, 1.5)).toEqual(path[2]);
    });

    it('should return the only point of a zero-length path without NaN', () => {
        const same = { latitude: 1, longitude: 1 };
        expect(pointAlongPath([same, { ...same }], 0.5)).toEqual(same);
    });
});

describe('splitPathAt', () => {
    const A = { latitude: 0, longitude: 0 };
    const B = { latitude: 0, longitude: 1 };
    const C = { latitude: 0, longitude: 2 };
    const D = { latitude: 0, longitude: 3 };

    it('should split at the segment nearest the point, each part ending at the point', () => {
        const mid = { latitude: 0.001, longitude: 1.5 };
        expect(splitPathAt([A, B, C, D], mid)).toEqual([
            [A, B, mid],
            [D, C, mid],
        ]);
    });

    it('should not repeat the split point when it is a vertex', () => {
        const [fromStart, fromEnd] = splitPathAt([A, B, C], B);
        expect(fromStart).toEqual([A, B]);
        expect(fromEnd).toEqual([C, B]);
    });

    it('should fall back to straight segments when the path has fewer than two points', () => {
        expect(splitPathAt([A], B)).toEqual([
            [A, B],
            [A, B],
        ]);
    });
});
