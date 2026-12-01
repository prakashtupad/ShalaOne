const PREFIX = 'shalaone_swr_v1_';
const TS_PREFIX = 'shalaone_swr_ts_v1_';
const IDB_NAME = 'shalaone_cms_cache';
const IDB_STORE = 'kv';
const memoryFallback = new Map();
const timestampFallback = new Map();

export const DEFAULT_CMS_TTL_MS = 15 * 60 * 1000; // 15 minutes
export const DEFAULT_TENANT_TTL_MS = 5 * 60 * 1000; // 5 minutes

let dbPromise = null;

function openCacheDb() {
  if (typeof window === 'undefined' || !window.indexedDB) {
    return Promise.resolve(null);
  }
  if (!dbPromise) {
    dbPromise = new Promise((resolve) => {
      try {
        const req = window.indexedDB.open(IDB_NAME, 1);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains(IDB_STORE)) {
            db.createObjectStore(IDB_STORE);
          }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
  }
  return dbPromise;
}

/**
 * Synchronous fast read (memory + small localStorage entries).
 */
export function readTenantCache(slug, key, fallback = null) {
  if (!slug) return fallback;
  const fullKey = `${PREFIX}${slug}_${key}`;
  if (memoryFallback.has(fullKey)) {
    return memoryFallback.get(fullKey);
  }
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(fullKey);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    memoryFallback.set(fullKey, parsed);
    return parsed;
  } catch {
    return fallback;
  }
}

/**
 * Async IndexedDB read — handles multi-megabyte base64 CMS image payloads (~10-20ms on refresh).
 */
export async function readTenantCacheAsync(slug, key, fallback = null) {
  if (!slug) return fallback;
  const fullKey = `${PREFIX}${slug}_${key}`;
  if (memoryFallback.has(fullKey)) {
    return memoryFallback.get(fullKey);
  }
  const db = await openCacheDb();
  if (!db) return readTenantCache(slug, key, fallback);

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const store = tx.objectStore(IDB_STORE);
      const req = store.get(fullKey);
      req.onsuccess = () => {
        if (req.result !== undefined && req.result !== null) {
          memoryFallback.set(fullKey, req.result);
          resolve(req.result);
        } else {
          resolve(readTenantCache(slug, key, fallback));
        }
      };
      req.onerror = () => resolve(readTenantCache(slug, key, fallback));
    } catch {
      resolve(readTenantCache(slug, key, fallback));
    }
  });
}

/**
 * Returns true if the cached entry for (slug, key) was written within ttlMs.
 */
export function isTenantCacheFresh(slug, key, ttlMs = DEFAULT_CMS_TTL_MS) {
  if (!slug || !key) return false;
  const tsKey = `${TS_PREFIX}${slug}_${key}`;
  let ts = timestampFallback.get(tsKey);
  if (ts === undefined && typeof window !== 'undefined') {
    try {
      const raw = window.localStorage.getItem(tsKey);
      if (raw) {
        ts = Number(raw);
        if (!Number.isNaN(ts)) timestampFallback.set(tsKey, ts);
      }
    } catch {
      // Ignore storage errors
    }
  }
  if (!ts || Number.isNaN(ts)) return false;
  return Date.now() - ts < ttlMs;
}

/**
 * Writes full payload to memory + IndexedDB (unlimited quota for base64 images)
 * and also to localStorage when small enough (< 500 KB).
 */
export function writeTenantCache(slug, key, value) {
  if (!slug || value === undefined || value === null) return;
  const fullKey = `${PREFIX}${slug}_${key}`;
  const tsKey = `${TS_PREFIX}${slug}_${key}`;
  const now = Date.now();
  memoryFallback.set(fullKey, value);
  timestampFallback.set(tsKey, now);
  if (typeof window === 'undefined') return;

  try {
    window.localStorage.setItem(tsKey, String(now));
  } catch {
    // Ignore storage errors
  }

  // Persist full payload (including multi-MB base64 images) to IndexedDB
  openCacheDb().then((db) => {
    if (!db) return;
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(value, fullKey);
    } catch {
      // Ignore IndexedDB errors
    }
  });

  // Also keep small metadata payloads in localStorage for 0ms synchronous reads
  try {
    const serialized = JSON.stringify(value);
    if (serialized.length < 500_000) {
      window.localStorage.setItem(fullKey, serialized);
    }
  } catch {
    // QuotaExceededError: IndexedDB already has the full payload
  }
}

/**
 * Clears cached CMS / tenant entries for a school so admin edits appear immediately.
 */
export function clearTenantCache(
  slug,
  keys = ['hero_carousel', 'about_us', 'campus_life', 'leadership', 'tenant']
) {
  if (!slug || !Array.isArray(keys)) return;
  const fullKeys = keys.map((k) => `${PREFIX}${slug}_${k}`);
  const tsKeys = keys.map((k) => `${TS_PREFIX}${slug}_${k}`);

  fullKeys.forEach((fk) => memoryFallback.delete(fk));
  tsKeys.forEach((tk) => timestampFallback.delete(tk));

  if (typeof window === 'undefined') return;
  try {
    fullKeys.forEach((fk) => window.localStorage.removeItem(fk));
    tsKeys.forEach((tk) => window.localStorage.removeItem(tk));
  } catch {
    // Ignore storage errors
  }

  openCacheDb().then((db) => {
    if (!db) return;
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      const store = tx.objectStore(IDB_STORE);
      fullKeys.forEach((fk) => store.delete(fk));
    } catch {
      // Ignore IndexedDB errors
    }
  });
}
