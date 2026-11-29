import { TtlCache } from '../cache';

const HOUR = 60 * 60 * 1000;

const createClock = (start = 0) => {
    let now = start;
    return {
        now: () => now,
        advance: (ms: number) => {
            now += ms;
        },
    };
};

describe('TtlCache', () => {
    it('should return a stored value before it expires', () => {
        const cache = new TtlCache<string>();
        cache.set('a', 'value', HOUR);
        expect(cache.get('a')).toBe('value');
    });

    it('should return undefined for an expired entry', () => {
        const clock = createClock();
        const cache = new TtlCache<string>({ now: clock.now });
        cache.set('a', 'value', 1000);
        clock.advance(1000);
        expect(cache.get('a')).toBeUndefined();
    });

    it('should drop an expired entry when it is read', () => {
        const clock = createClock();
        const cache = new TtlCache<string>({ now: clock.now });
        cache.set('a', 'value', 1000);
        clock.advance(1001);
        cache.get('a');
        expect(cache.size).toBe(0);
    });

    it('should evict expired entries when a new entry is written', () => {
        const clock = createClock();
        const cache = new TtlCache<string>({ now: clock.now });
        cache.set('short', 'x', 1000);
        cache.set('long', 'y', HOUR);
        clock.advance(2000);
        cache.set('new', 'z', HOUR);
        expect(cache.size).toBe(2);
    });

    it('should evict the least-recently-used entry beyond 200 entries', () => {
        const cache = new TtlCache<number>();
        for (let i = 0; i < 200; i++) {
            cache.set(`key${i}`, i, HOUR);
        }
        cache.get('key0'); // key0 becomes most recently used; key1 is now the oldest

        cache.set('key200', 200, HOUR);

        expect(cache.size).toBe(200);
        expect(cache.get('key0')).toBe(0);
        expect(cache.get('key1')).toBeUndefined();
        expect(cache.get('key200')).toBe(200);
    });

    it('should honour a custom maximum size', () => {
        const cache = new TtlCache<number>({ maxEntries: 2 });
        cache.set('a', 1, HOUR);
        cache.set('b', 2, HOUR);
        cache.set('c', 3, HOUR);
        expect(cache.get('a')).toBeUndefined();
        expect(cache.size).toBe(2);
    });

    it('should replace an existing entry without growing', () => {
        const cache = new TtlCache<number>();
        cache.set('a', 1, HOUR);
        cache.set('a', 2, HOUR);
        expect(cache.get('a')).toBe(2);
        expect(cache.size).toBe(1);
    });

    it('should remove everything on clear', () => {
        const cache = new TtlCache<number>();
        cache.set('a', 1, HOUR);
        cache.clear();
        expect(cache.get('a')).toBeUndefined();
    });
});
