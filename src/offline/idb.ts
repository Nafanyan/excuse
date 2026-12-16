import { get, set } from 'idb-keyval';

const safeGet = async <T,>(key: string): Promise<T | undefined> => { try { return await get<T>(key); } catch { return undefined; } };
const safeSet = async (key: string, value: unknown) => { try { await set(key, value); } catch { /* storage unavailable */ } };

/** After this long without an answer, a cached copy is shown instead (weak venue Wi-Fi). */
export const NETWORK_TIMEOUT_MS = 4000;

/**
 * Fresh data when online (and remember it). When the network fails, or is too slow and a cached
 * copy exists, the cached copy; the request keeps going and refreshes the cache for next time.
 */
export async function networkFirst<T>(key: string, fetcher: () => Promise<T>): Promise<T> {
  const fresh = fetcher().then(async (value) => { await safeSet(key, value); return value; });
  fresh.catch(() => {});
  let timer: ReturnType<typeof setTimeout> | undefined;
  const slow = new Promise<'slow'>((resolve) => { timer = setTimeout(() => resolve('slow'), NETWORK_TIMEOUT_MS); });
  try {
    const first = await Promise.race([fresh, slow]);
    if (first !== 'slow') return first;
    const cached = await safeGet<T>(key);
    return cached !== undefined ? cached : await fresh;
  } catch (e) {
    const cached = await safeGet<T>(key);
    if (cached !== undefined) return cached;
    throw e;
  } finally {
    clearTimeout(timer);
  }
}

/** For immutable data such as stored part files. */
export async function cacheFirst<T>(key: string, fetcher: () => Promise<T>): Promise<T> {
  const cached = await safeGet<T>(key);
  if (cached !== undefined) return cached;
  const value = await fetcher();
  await safeSet(key, value);
  return value;
}
