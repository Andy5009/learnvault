'use client';

import { useEffect, useCallback } from 'react';
import { syncOfflineData } from './sync';
import { refreshFromRemote } from './data-service';

/** Sync pending changes and cache remote data whenever the app is online. */
export function useOfflineSync(onRefresh: () => void | Promise<void>) {
  const runSync = useCallback(async () => {
    if (!navigator.onLine) return;
    await syncOfflineData();
    await refreshFromRemote();
    await onRefresh();
  }, [onRefresh]);

  useEffect(() => {
    if (navigator.onLine) {
      runSync();
    } else {
      void onRefresh();
    }

    const handleOnline = () => {
      void runSync();
    };

    window.addEventListener('online', handleOnline);
    return () => window.removeEventListener('online', handleOnline);
  }, [onRefresh, runSync]);
}
