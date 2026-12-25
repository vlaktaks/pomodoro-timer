export const KEYS = {
  settings: 'pomodoro.settings',
  timer: 'pomodoro.timer',
  tasks: 'pomodoro.tasks',
  history: 'pomodoro.history',
  challenge: 'pomodoro.challenge',
  focusTask: 'pomodoro.focusTask',
  tracks: 'pomodoro.tracks',
  lang: 'pomodoro.lang',
} as const;

export const BG_IMAGE_ID = 'bg-image';

export function loadJSON<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function saveJSON(key: string, value: unknown): void {
  localStorage.setItem(key, JSON.stringify(value));
}

/**
 * Write several JSON keys synchronously; on failure restore every key already
 * written. Returns a rollback function for compensating a later step.
 */
export function saveJSONAll(entries: [string, unknown][]): () => void {
  const previous = new Map<string, string | null>();
  const written: string[] = [];
  const restore = (keys: string[]) => {
    for (const key of keys) {
      const old = previous.get(key);
      try {
        if (old === null || old === undefined) localStorage.removeItem(key);
        else localStorage.setItem(key, old);
      } catch {
        // Best-effort rollback of the remaining keys.
      }
    }
  };
  try {
    for (const [key, value] of entries) {
      previous.set(key, localStorage.getItem(key));
      localStorage.setItem(key, JSON.stringify(value));
      written.push(key);
    }
  } catch (e) {
    restore(written);
    throw e;
  }
  return () => restore(written);
}

// --- IndexedDB: audio blobs and the custom background image stay local ---

const DB_NAME = 'pomodoro-files';
let dbPromise: Promise<IDBDatabase> | null = null;

function db(): Promise<IDBDatabase> {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => req.result.createObjectStore('files');
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }
  return dbPromise;
}

export async function putFile(id: string, blob: Blob): Promise<void> {
  const d = await db();
  await new Promise<void>((resolve, reject) => {
    const tx = d.transaction('files', 'readwrite');
    tx.objectStore('files').put(blob, id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function getFile(id: string): Promise<Blob | undefined> {
  const d = await db();
  return new Promise((resolve, reject) => {
    const req = d.transaction('files').objectStore('files').get(id);
    req.onsuccess = () => resolve(req.result as Blob | undefined);
    req.onerror = () => reject(req.error);
  });
}

export async function deleteFile(id: string): Promise<void> {
  const d = await db();
  await new Promise<void>((resolve, reject) => {
    const tx = d.transaction('files', 'readwrite');
    tx.objectStore('files').delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

/** Atomically replace every stored media blob (used by explicit backup import). */
export async function replaceFiles(entries: [string, Blob][]): Promise<void> {
  const d = await db();
  await new Promise<void>((resolve, reject) => {
    const tx = d.transaction('files', 'readwrite');
    const store = tx.objectStore('files');
    try {
      store.clear();
      for (const [id, blob] of entries) store.put(blob, id);
    } catch (e) {
      try {
        tx.abort();
      } catch {
        // Transaction already finished.
      }
      reject(e);
      return;
    }
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('media transaction failed'));
    tx.onabort = () => reject(tx.error ?? new Error('media transaction aborted'));
  });
}
