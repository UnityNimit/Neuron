import { useState, useEffect, useCallback, useRef } from 'react';

const GITHUB_RELEASES_API = 'https://api.github.com/repos/UnityNimit/Neuron/releases';
const STORAGE_KEY = 'neuron_total_downloads_cache';
const DEFAULT_BASELINE = 1014;
const INITIAL_GITHUB_SNAPSHOT = 22;
const POLL_INTERVAL_MS = 5000;

function readCachedTotal() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_BASELINE;
    const parsed = JSON.parse(raw);
    if (typeof parsed?.count === 'number' && parsed.count >= 0) {
      return Math.max(DEFAULT_BASELINE, parsed.count);
    }
  } catch {
    // ignore storage errors
  }
  return DEFAULT_BASELINE;
}

export function useDownloadCount() {
  const [totalDownloads, setTotalDownloads] = useState(readCachedTotal);
  const [localClicks, setLocalClicks] = useState(0);
  const backoffUntilRef = useRef(0);

  const fetchLiveCount = useCallback(async () => {
    if (Date.now() < backoffUntilRef.current) return;
    try {
      const res = await fetch(GITHUB_RELEASES_API, {
        headers: { Accept: 'application/vnd.github+json' },
        cache: 'no-cache'
      });
      if (res.status === 403 || res.status === 429) {
        backoffUntilRef.current = Date.now() + 60000;
        return;
      }
      if (!res.ok) return;
      const releases = await res.json();
      if (!Array.isArray(releases)) return;

      let sum = 0;
      for (const release of releases) {
        if (!Array.isArray(release?.assets)) continue;
        for (const asset of release.assets) {
          sum += Number(asset?.download_count || 0);
        }
      }

      if (sum > 0) {
        const effectiveTotal = DEFAULT_BASELINE + Math.max(0, sum - INITIAL_GITHUB_SNAPSHOT);
        setTotalDownloads(prev => Math.max(prev, effectiveTotal));
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify({ count: effectiveTotal, ts: Date.now() }));
        } catch {
          // ignore storage errors
        }
      }
    } catch {
      // Keep cached/baseline value when offline or rate-limited
    }
  }, []);

  useEffect(() => {
    const kickoff = setTimeout(() => {
      fetchLiveCount();
    }, 0);

    const interval = setInterval(() => {
      if (document.visibilityState === 'visible') {
        fetchLiveCount();
      }
    }, POLL_INTERVAL_MS);

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        fetchLiveCount();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      clearTimeout(kickoff);
      clearInterval(interval);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [fetchLiveCount]);

  const registerDownloadClick = useCallback(() => {
    setLocalClicks(prev => prev + 1);
  }, []);

  return {
    totalDownloads: totalDownloads + localClicks,
    registerDownloadClick
  };
}
