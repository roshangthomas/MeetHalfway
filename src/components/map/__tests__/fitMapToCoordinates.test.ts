import { MAP_DELTAS } from '../../../constants';
import { fitMapToCoordinates, MAP_FIT_MARGIN } from '../fitMapToCoordinates';

const createMap = () => ({ fitToCoordinates: jest.fn() });

const USER = { latitude: 37.76, longitude: -122.42 };
const THEM = { latitude: 37.8, longitude: -122.26 };

describe('fitMapToCoordinates', () => {
    it('should fit every coordinate with the margin added to each overlay inset', () => {
        const map = createMap();

        fitMapToCoordinates(map, [USER, THEM], { top: 100, bottom: 400 });

        expect(map.fitToCoordinates).toHaveBeenCalledWith([USER, THEM], {
            edgePadding: {
                top: 100 + MAP_FIT_MARGIN,
                right: MAP_FIT_MARGIN,
                bottom: 400 + MAP_FIT_MARGIN,
                left: MAP_FIT_MARGIN,
            },
            animated: true,
        });
    });

    it('should round insets to whole points when they come from layout', () => {
        const map = createMap();

        fitMapToCoordinates(map, [USER, THEM], { bottom: 412.6 });

        expect(map.fitToCoordinates.mock.calls[0][1].edgePadding.bottom).toBe(413 + MAP_FIT_MARGIN);
    });

    it('should jump without animating when asked to', () => {
        const map = createMap();

        fitMapToCoordinates(map, [USER, THEM], {}, { animated: false });

        expect(map.fitToCoordinates.mock.calls[0][1].animated).toBe(false);
    });

    it('should frame a single coordinate in a default-sized area around it', () => {
        const map = createMap();

        fitMapToCoordinates(map, [USER]);

        expect(map.fitToCoordinates.mock.calls[0][0]).toEqual([
            { latitude: USER.latitude - MAP_DELTAS.LATITUDE / 2, longitude: USER.longitude - MAP_DELTAS.LONGITUDE / 2 },
            { latitude: USER.latitude + MAP_DELTAS.LATITUDE / 2, longitude: USER.longitude + MAP_DELTAS.LONGITUDE / 2 },
        ]);
    });

    it('should skip coordinates that are not real positions', () => {
        const map = createMap();

        fitMapToCoordinates(map, [USER, { latitude: Number.NaN, longitude: 0 }, { latitude: 95, longitude: 0 }, THEM]);

        expect(map.fitToCoordinates.mock.calls[0][0]).toEqual([USER, THEM]);
    });

    it('should do nothing and report false when there is nothing to fit', () => {
        const map = createMap();

        expect(fitMapToCoordinates(map, [])).toBe(false);
        expect(map.fitToCoordinates).not.toHaveBeenCalled();
    });

    it('should report false when the map is not mounted yet', () => {
        expect(fitMapToCoordinates(null, [USER, THEM])).toBe(false);
    });

    it('should report true after fitting', () => {
        expect(fitMapToCoordinates(createMap(), [USER, THEM])).toBe(true);
    });
});
