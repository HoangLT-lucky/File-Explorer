import { validLayout, validLayouts, type WorkspaceLayout } from './layouts';

const legacyKey = 'explorer.named-layouts.v1';
const storeName = 'layouts';

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('explorer.named-layouts', 1);
    request.onupgradeneeded = () => {
      const store = request.result.createObjectStore(storeName);
      let legacy: unknown;
      try {
        const raw = localStorage.getItem(legacyKey);
        if (raw && raw.length <= 8_000_000) legacy = JSON.parse(raw);
      } catch {
        // Malformed legacy storage must not prevent creating the database.
      }
      if (validLayouts(legacy)) {
        for (const [name, layout] of Object.entries(legacy)) store.add(layout, name);
        request.transaction!.oncomplete = () => {
          try {
            localStorage.removeItem(legacyKey);
          } catch {
            /* Already migrated. */
          }
        };
      }
    };
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);
  });
}

async function transaction<T>(
  mode: IDBTransactionMode,
  run: (store: IDBObjectStore) => IDBRequest<T>,
) {
  const db = await open();
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction(storeName, mode);
      tx.onabort = () => reject(tx.error ?? Error('Layout transaction aborted'));
      const request = run(tx.objectStore(storeName));
      tx.oncomplete = () => resolve(request.result);
    });
  } finally {
    db.close();
  }
}

// Only fetch large tab snapshots on demand.
export async function layoutNames() {
  const keys = await transaction('readonly', (store) => store.getAllKeys());
  return keys.filter((key): key is string => typeof key === 'string');
}
export async function loadLayout(name: string) {
  const layout: unknown = await transaction('readonly', (store) => store.get(name));
  if (!validLayout(layout)) throw Error('Missing or invalid layout');
  return layout;
}
export function removeLayout(name: string) {
  return transaction('readwrite', (store) => store.delete(name));
}
export async function addLayout(name: string, layout: WorkspaceLayout) {
  // Serialize the check and insert across all windows, including concurrent saves.
  let error = '';
  await transaction('readwrite', (store) => {
    const keys = store.getAllKeys();
    keys.onsuccess = () => {
      if (keys.result.includes(name))
        error = 'That name is already saved. Choose another name or remove the old layout.';
      else if (keys.result.length >= 20)
        error = '20 layouts are saved. Remove one before adding another.';
      else {
        try {
          store.add(layout, name);
        } catch {
          store.transaction.abort();
        }
      }
    };
    return keys;
  });
  return error;
}
