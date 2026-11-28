const DEFAULT_MAX_ENTRIES = 200;

interface CacheEntry<V> {
    value: V;
    expiresAt: number;
}

interface TtlCacheOptions {
    maxEntries?: number;
    now?: () => number;
}

/**
 * Size-bounded cache with per-entry expiry. Reads refresh recency (LRU); expired
 * entries are dropped on read and swept on write, so memory stays bounded.
 */
export class TtlCache<V> {
    private readonly entries = new Map<string, CacheEntry<V>>();
    private readonly maxEntries: number;
    private readonly now: () => number;

    constructor(options: TtlCacheOptions = {}) {
        this.maxEntries = options.maxEntries ?? DEFAULT_MAX_ENTRIES;
        this.now = options.now ?? Date.now;
    }

    get size(): number {
        return this.entries.size;
    }

    get(key: string): V | undefined {
        const entry = this.entries.get(key);
        if (!entry) {
            return undefined;
        }
        if (entry.expiresAt <= this.now()) {
            this.entries.delete(key);
            return undefined;
        }
        // Re-insert so Map iteration order reflects recency (oldest first).
        this.entries.delete(key);
        this.entries.set(key, entry);
        return entry.value;
    }

    set(key: string, value: V, ttlMs: number): void {
        this.evictExpired();
        this.entries.delete(key);
        this.entries.set(key, { value, expiresAt: this.now() + ttlMs });

        while (this.entries.size > this.maxEntries) {
            const oldestKey = this.entries.keys().next().value;
            if (oldestKey === undefined) {
                break;
            }
            this.entries.delete(oldestKey);
        }
    }

    clear(): void {
        this.entries.clear();
    }

    private evictExpired(): void {
        const now = this.now();
        for (const [key, entry] of this.entries) {
            if (entry.expiresAt <= now) {
                this.entries.delete(key);
            }
        }
    }
}
