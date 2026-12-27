const DB_NAME = "logostable.browser.v1";
const DB_VERSION = 2;
const STORE_NAME = "activePdf";
const LIBRARY_STORE_NAME = "libraryItems";
const RECORD_KEY = "current";
const PAGE_STORAGE_KEY = "logostable.browser-pdf-page.v1";

export type LibraryItemKind = "book" | "article";

export interface LibraryItemMeta {
  id: string;
  kind: LibraryItemKind;
  title: string;
  subtitle?: string;
  superTitle?: string;
  author?: string;
  publisher?: string;
  coverDataUrl?: string;
  coverAspect?: number;
  fileName: string;
  sizeBytes: number;
  addedAt: string;
  lastPage: number;
}

export interface StoredLibraryRecord extends LibraryItemMeta {
  buffer?: ArrayBuffer;
}

export interface StoredBrowserPdf {
  bytes: Uint8Array;
  fileName: string;
  page: number;
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("IndexedDB is not available."));
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
      if (!db.objectStoreNames.contains(LIBRARY_STORE_NAME)) {
        db.createObjectStore(LIBRARY_STORE_NAME, { keyPath: "id" });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(request.error ?? new Error("Failed to open IndexedDB."));
  });
}

export async function saveBrowserPdf(
  bytes: Uint8Array,
  fileName: string,
  page = 1,
): Promise<void> {
  const db = await openDatabase();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      const store = tx.objectStore(STORE_NAME);
      // Copy into a standalone ArrayBuffer so pdf.js worker transfers cannot detach it.
      const copy = new Uint8Array(bytes);
      store.put({ buffer: copy.buffer, fileName }, RECORD_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () =>
        reject(tx.error ?? new Error("Failed to store PDF in IndexedDB."));
    });
    try {
      window.localStorage.setItem(PAGE_STORAGE_KEY, String(page));
    } catch {
      // Ignore localStorage quota/availability errors for page number.
    }
  } finally {
    db.close();
  }
}

export function saveBrowserPdfPage(page: number): void {
  try {
    window.localStorage.setItem(PAGE_STORAGE_KEY, String(page));
  } catch {
    // Ignore localStorage errors.
  }
}

export async function loadBrowserPdf(): Promise<StoredBrowserPdf | null> {
  const db = await openDatabase();
  try {
    const record = await new Promise<{ buffer?: ArrayBuffer; fileName?: string } | undefined>(
      (resolve, reject) => {
        const tx = db.transaction(STORE_NAME, "readonly");
        const store = tx.objectStore(STORE_NAME);
        const request = store.get(RECORD_KEY);
        request.onsuccess = () =>
          resolve(
            request.result as { buffer?: ArrayBuffer; fileName?: string } | undefined,
          );
        request.onerror = () =>
          reject(request.error ?? new Error("Failed to read PDF from IndexedDB."));
      },
    );

    if (!record || !(record.buffer instanceof ArrayBuffer) || typeof record.fileName !== "string") {
      return null;
    }

    let page = 1;
    try {
      const savedPage = Number(window.localStorage.getItem(PAGE_STORAGE_KEY));
      if (Number.isInteger(savedPage) && savedPage >= 1) {
        page = savedPage;
      }
    } catch {
      // Default to page 1.
    }

    return {
      bytes: new Uint8Array(record.buffer),
      fileName: record.fileName,
      page,
    };
  } finally {
    db.close();
  }
}

export async function listLibraryItems(): Promise<LibraryItemMeta[]> {
  const db = await openDatabase();
  try {
    const records = await new Promise<StoredLibraryRecord[]>((resolve, reject) => {
      const tx = db.transaction(LIBRARY_STORE_NAME, "readonly");
      const store = tx.objectStore(LIBRARY_STORE_NAME);
      const request = store.getAll();
      request.onsuccess = () =>
        resolve((request.result as StoredLibraryRecord[] | undefined) ?? []);
      request.onerror = () =>
        reject(request.error ?? new Error("Failed to list library items."));
    });
    return records
      .map(({ buffer: _buffer, ...meta }) => meta)
      .sort((a, b) => b.addedAt.localeCompare(a.addedAt));
  } finally {
    db.close();
  }
}

export async function saveLibraryItem(
  meta: LibraryItemMeta,
  bytes?: Uint8Array | null,
): Promise<void> {
  const db = await openDatabase();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(LIBRARY_STORE_NAME, "readwrite");
      const store = tx.objectStore(LIBRARY_STORE_NAME);
      const record: StoredLibraryRecord = {
        ...meta,
        buffer: bytes ? new Uint8Array(bytes).buffer : undefined,
      };
      store.put(record);
      tx.oncomplete = () => resolve();
      tx.onerror = () =>
        reject(tx.error ?? new Error("Failed to save library item."));
    });
  } finally {
    db.close();
  }
}

export async function loadLibraryItemBytes(
  id: string,
): Promise<{ meta: LibraryItemMeta; bytes: Uint8Array | null } | null> {
  const db = await openDatabase();
  try {
    const record = await new Promise<StoredLibraryRecord | undefined>(
      (resolve, reject) => {
        const tx = db.transaction(LIBRARY_STORE_NAME, "readonly");
        const store = tx.objectStore(LIBRARY_STORE_NAME);
        const request = store.get(id);
        request.onsuccess = () =>
          resolve(request.result as StoredLibraryRecord | undefined);
        request.onerror = () =>
          reject(request.error ?? new Error("Failed to load library item."));
      },
    );
    if (!record) return null;
    const { buffer, ...meta } = record;
    return {
      meta,
      bytes: buffer instanceof ArrayBuffer ? new Uint8Array(buffer) : null,
    };
  } finally {
    db.close();
  }
}

export async function updateLibraryItemMeta(
  id: string,
  patch: Partial<LibraryItemMeta>,
): Promise<LibraryItemMeta | null> {
  const db = await openDatabase();
  try {
    return await new Promise<LibraryItemMeta | null>((resolve, reject) => {
      const tx = db.transaction(LIBRARY_STORE_NAME, "readwrite");
      const store = tx.objectStore(LIBRARY_STORE_NAME);
      const getReq = store.get(id);
      getReq.onsuccess = () => {
        const existing = getReq.result as StoredLibraryRecord | undefined;
        if (!existing) {
          resolve(null);
          return;
        }
        const updated: StoredLibraryRecord = {
          ...existing,
          ...patch,
          id: existing.id,
          kind: existing.kind,
          buffer: existing.buffer,
        };
        store.put(updated);
        const { buffer: _buffer, ...meta } = updated;
        tx.oncomplete = () => resolve(meta);
      };
      getReq.onerror = () =>
        reject(getReq.error ?? new Error("Failed to read library item."));
      tx.onerror = () =>
        reject(tx.error ?? new Error("Failed to update library item."));
    });
  } finally {
    db.close();
  }
}

export async function deleteLibraryItem(id: string): Promise<void> {
  const db = await openDatabase();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(LIBRARY_STORE_NAME, "readwrite");
      const store = tx.objectStore(LIBRARY_STORE_NAME);
      store.delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () =>
        reject(tx.error ?? new Error("Failed to delete library item."));
    });
  } finally {
    db.close();
  }
}

