/**
 * Per-user persistence (this browser / device — localStorage + IndexedDB).
 *
 *  - wallet:      credits + songs played
 *  - cosmetics:   owned + equipped marketplace items
 *  - track meta:  ordered list of the user's added songs
 *  - track blobs: the actual audio files, in IndexedDB so they survive reloads
 *
 * Every reader is defensive: private-mode / storage-disabled browsers just
 * fall back to an in-memory session.
 */

import { DEFAULT_EQUIPPED, DEFAULT_OWNED, INFINITE_COINS, STARTING_CREDITS, itemById } from '../market/catalog';

const K_WALLET = 'the-visualizer:wallet:v1';
const K_COSMETICS = 'the-visualizer:cosmetics:v1';
const K_TRACKS = 'the-visualizer:tracks:v1';
const K_SELECTED = 'the-visualizer:selected:v1';

const DB_NAME = 'the-visualizer';
const DB_STORE = 'tracks';
const DB_VERSION = 1;

/* ------------------------------------------------------------ localStorage */

function read(key) {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function write(key, value) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage unavailable */
  }
}

/* ----------------------------------------------------------------- wallet */

export function loadWallet() {
  const w = read(K_WALLET);
  if (INFINITE_COINS) {
    return {
      credits: 999999,
      songsPlayed: w && Number.isFinite(w.songsPlayed) ? Math.max(0, Math.floor(w.songsPlayed)) : 0,
      welcomed: true,
    };
  }
  if (!w || typeof w !== 'object') {
    return { credits: STARTING_CREDITS, songsPlayed: 0, welcomed: true };
  }
  // clear any leftover 999999 balance from the temporary infinite-coins test mode
  const rawCredits = Number.isFinite(w.credits) ? Math.max(0, Math.floor(w.credits)) : STARTING_CREDITS;
  return {
    credits: rawCredits >= 900000 ? STARTING_CREDITS : rawCredits,
    songsPlayed: Number.isFinite(w.songsPlayed) ? Math.max(0, Math.floor(w.songsPlayed)) : 0,
    welcomed: true,
  };
}

export function saveWallet(wallet) {
  write(K_WALLET, { credits: wallet.credits, songsPlayed: wallet.songsPlayed });
}

/* -------------------------------------------------------------- cosmetics */

export function loadCosmetics() {
  const c = read(K_COSMETICS);
  const owned = Array.isArray(c?.owned)
    ? c.owned.filter((id) => typeof id === 'string' && Boolean(itemById(id)))
    : [];
  const rawEquipped = c?.equipped && typeof c.equipped === 'object' ? c.equipped : {};
  const equipped = { ...DEFAULT_EQUIPPED };
  for (const key of Object.keys(DEFAULT_EQUIPPED)) {
    const candidate = rawEquipped[key];
    if (typeof candidate === 'string' && itemById(candidate)) {
      equipped[key] = candidate;
    }
  }
  const mergedOwned = [...new Set([...DEFAULT_OWNED, ...owned])];
  return { owned: mergedOwned, equipped };
}

export function saveCosmetics(cosmetics) {
  write(K_COSMETICS, cosmetics);
}

/* ------------------------------------------------------------- track meta */

export function loadTrackMeta() {
  const list = read(K_TRACKS);
  if (!Array.isArray(list)) return [];
  return list
    .filter((t) => t && typeof t.id === 'string' && typeof t.name === 'string')
    .map((t) => ({ id: t.id, name: t.name }));
}

export function saveTrackMeta(list) {
  write(
    K_TRACKS,
    list.map((t) => ({ id: t.id, name: t.name }))
  );
}

export function loadSelectedId() {
  const id = read(K_SELECTED);
  return typeof id === 'string' ? id : null;
}

export function saveSelectedId(id) {
  write(K_SELECTED, id);
}

/* ------------------------------------------------------- IndexedDB blobs */

let dbPromise = null;

function openDb() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    try {
      if (typeof indexedDB === 'undefined') {
        reject(new Error('no-indexeddb'));
        return;
      }
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(DB_STORE)) db.createObjectStore(DB_STORE, { keyPath: 'id' });
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error || new Error('idb-open-failed'));
    } catch (err) {
      reject(err);
    }
  }).catch((err) => {
    dbPromise = null;
    throw err;
  });
  return dbPromise;
}

function tx(mode, fn) {
  return openDb().then(
    (db) =>
      new Promise((resolve, reject) => {
        try {
          const t = db.transaction(DB_STORE, mode);
          const store = t.objectStore(DB_STORE);
          const out = fn(store);
          t.oncomplete = () => resolve(out?.result ?? out);
          t.onerror = () => reject(t.error || new Error('idb-tx-failed'));
          t.onabort = () => reject(t.error || new Error('idb-abort'));
        } catch (err) {
          reject(err);
        }
      })
  );
}

/** Persist one audio file so the song survives reloads. */
export function putTrack(id, name, blob) {
  if (!blob) return Promise.resolve();
  return tx('readwrite', (s) => s.put({ id, name, blob })).catch(() => {});
}

/** Remove a song's audio file. */
export function deleteTrack(id) {
  return tx('readwrite', (s) => s.delete(id)).catch(() => {});
}

/** @returns {Promise<Array<{id,name,blob}>>} */
export function allTracks() {
  return tx('readonly', (s) => s.getAll())
    .then((rows) => (Array.isArray(rows) ? rows.filter((r) => r && r.blob) : []))
    .catch(() => []);
}
