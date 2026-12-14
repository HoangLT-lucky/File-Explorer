import { colors, labels, type Rules, type Mark } from './model';
export type Album = { name: string; members: Set<string>; rules?: Rules };
export type Catalog = { marks: Map<string, Mark>; albums: Album[] };
export function blank(): Catalog {
  return { marks: new Map(), albums: [] };
}
function valid(data: Catalog) {
  return (
    data.marks instanceof Map &&
    [...data.marks].every(
      ([key, m]) =>
        typeof key === 'string' &&
        Number.isInteger(m.rating) &&
        m.rating >= 0 &&
        m.rating <= 5 &&
        (m.color === '' || colors.includes(m.color)) &&
        ['Pick', 'Reject', ''].includes(m.flag),
    ) &&
    Array.isArray(data.albums) &&
    data.albums.length <= 100 &&
    data.albums.every(
      (a) =>
        typeof a.name === 'string' &&
        a.name.length <= 80 &&
        a.members instanceof Set &&
        (!a.rules ||
          Object.entries(a.rules).every(
            ([k, v]) => Object.hasOwn(labels, k) && typeof v === 'string' && v.length <= 520,
          )),
    )
  );
}

// A single read/modify/write transaction per batch serializes edits across windows.
// Never replace a corrupt or unreadable record with an empty catalog.
export function transact(folder: string, edit?: (data: Catalog) => void): Promise<Catalog> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open('explorer.photography', 1);
    open.onupgradeneeded = () => open.result.createObjectStore('folders');
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      const tx = db.transaction('folders', edit ? 'readwrite' : 'readonly');
      const store = tx.objectStore('folders');
      const read = store.get(folder);
      let data: Catalog;
      read.onsuccess = () => {
        try {
          data = (read.result as Catalog | undefined) ?? blank();
          if (!valid(data)) throw new Error('Invalid catalog');
          if (edit) {
            edit(data);
            if (!valid(data)) throw new Error('Invalid edit');
            store.put(data, folder);
          }
        } catch {
          tx.abort();
        }
      };
      tx.onabort = () => reject(tx.error);
      tx.oncomplete = () => resolve(data);
      db.close();
    };
  });
}
