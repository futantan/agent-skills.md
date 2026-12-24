type Entry<T> = { value: Promise<T>; expires: number; weight: number };

type TimedCacheOptions<T> = {
  ttlMs: number;
  // A failure is remembered too, for a shorter time, so a source that is down
  // or rate limited is not asked again by every caller.
  errorTtlMs: number;
  maxWeight: number;
  weigh: (value: T) => number;
  now?: () => number;
};

// Remembers what `load` answered for a key, in this process's memory. Callers
// that ask while a load is running share its promise. Once the stored values
// weigh more than `maxWeight`, the ones loaded longest ago are dropped.
// `forget` drops the keys it is asked about, so their next read loads again.
export function timedCache<T>({
  ttlMs,
  errorTtlMs,
  maxWeight,
  weigh,
  now = Date.now,
}: TimedCacheOptions<T>) {
  const entries = new Map<string, Entry<T>>();
  let totalWeight = 0;

  const drop = (key: string) => {
    totalWeight -= entries.get(key)?.weight ?? 0;
    entries.delete(key);
  };

  function get(key: string, load: () => Promise<T>): Promise<T> {
    const hit = entries.get(key);
    if (hit && hit.expires > now()) {
      return hit.value;
    }
    drop(key);

    const entry: Entry<T> = {
      value: load(),
      expires: now() + ttlMs,
      weight: 0,
    };
    entries.set(key, entry);
    entry.value.then(
      (value) => {
        if (entries.get(key) !== entry) {
          return;
        }
        entry.weight = weigh(value);
        totalWeight += entry.weight;
        for (const oldest of entries.keys()) {
          if (totalWeight <= maxWeight) {
            break;
          }
          drop(oldest);
        }
      },
      () => {
        if (entries.get(key) === entry) {
          entry.expires = now() + errorTtlMs;
        }
      }
    );
    return entry.value;
  }

  function forget(matches: (key: string) => boolean) {
    for (const key of [...entries.keys()]) {
      if (matches(key)) {
        drop(key);
      }
    }
  }

  return Object.assign(get, { forget });
}
