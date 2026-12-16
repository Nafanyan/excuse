import { get, set } from 'idb-keyval';

const safeGet = async <T,>(key: string): Promise<T | undefined> => { try { return await get<T>(key); } catch { return undefined; } };
const safeSet = async (key: string, value: unknown) => { try { await set(key, value); } catch { /* storage unavailable */ } };

/** Fresh data when online (and remember it); the last remembered copy when the network fails. */
export async function networkFirst<T>(key: string, fetcher: () => Promise<T>): Promise<T> {
  try {
    const value = await fetcher();
    await safeSet(key, value);
    return value;
  } catch (e) {
    const cached = await safeGet<T>(key);
    if (cached !== undefined) return cached;
    throw e;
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
