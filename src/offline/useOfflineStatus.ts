import { useEffect, useState } from 'react';
import { cacheSetlist, type CacheReport } from './cache';

/** Opening a setlist downloads everything it needs and reports what is (not) on the device. */
export function useOfflineStatus(setlistId: string, refreshKey: unknown = null): CacheReport | null {
  const [report, setReport] = useState<CacheReport | null>(null);
  useEffect(() => {
    let alive = true;
    setReport(null);
    cacheSetlist(setlistId).then((r) => alive && setReport(r)).catch(() => alive && setReport({ total: 0, cached: 0, missing: [], failed: true }));
    const again = () => cacheSetlist(setlistId).then((r) => alive && setReport(r)).catch(() => {});
    window.addEventListener('online', again);
    return () => { alive = false; window.removeEventListener('online', again); };
  }, [setlistId, refreshKey]);
  return report;
}
