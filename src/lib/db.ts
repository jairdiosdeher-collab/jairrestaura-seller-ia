import type { WorkspaceState } from '../types';
import { createInitialState } from './constants';

const DB_NAME = 'jairrestaura_seller_ia_db';
const DB_VERSION = 1;
const STORE_NAME = 'workspace';
const STATE_KEY = 'primary_state_v1';
const FALLBACK_KEY = 'jairrestaura_seller_ia_fallback_v1';

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('IndexedDB open error'));
  });
}

function isValidState(value: unknown): value is WorkspaceState {
  if (!value || typeof value !== 'object') return false;
  const s = value as Partial<WorkspaceState>;
  return (
    Array.isArray(s.businesses) &&
    s.businesses.length > 0 &&
    typeof s.activeBusinessId === 'string' &&
    Array.isArray(s.products) &&
    Array.isArray(s.contacts) &&
    Array.isArray(s.conversations) &&
    Array.isArray(s.sales)
  );
}

export async function loadWorkspaceState(): Promise<WorkspaceState> {
  try {
    const db = await openDatabase();
    const data = await new Promise<unknown>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(STATE_KEY);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    db.close();
    if (isValidState(data)) {
      return {
        ...createInitialState(),
        ...data,
      };
    }
  } catch {
    // Fallback to localStorage if IndexedDB is blocked
    try {
      const raw = localStorage.getItem(FALLBACK_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as unknown;
        if (isValidState(parsed)) {
          return { ...createInitialState(), ...parsed };
        }
      }
    } catch {
      // Ignore storage errors
    }
  }

  const fresh = createInitialState();
  await saveWorkspaceState(fresh);
  return fresh;
}

export async function saveWorkspaceState(state: WorkspaceState): Promise<void> {
  try {
    const db = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.put(state, STATE_KEY);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
    db.close();
  } catch {
    try {
      localStorage.setItem(FALLBACK_KEY, JSON.stringify(state));
    } catch {
      // Ignore quota errors
    }
  }
}

export function exportJsonFile(data: unknown, filename: string): void {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function exportCsvFile(headers: string[], rows: Array<Array<string | number | boolean | null>>, filename: string): void {
  const esc = (v: string | number | boolean | null) => {
    const s = v === null || v === undefined ? '' : String(v);
    if (s.includes(',') || s.includes('"') || s.includes('\n')) {
      return `"${s.replaceAll('"', '""')}"`;
    }
    return s;
  };
  const csv = [headers.map(esc).join(','), ...rows.map((r) => r.map(esc).join(','))].join('\n');
  const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function parseImportedWorkspace(jsonText: string): WorkspaceState {
  const parsed = JSON.parse(jsonText) as unknown;
  if (!isValidState(parsed)) {
    throw new Error('El archivo no corresponde a una copia de seguridad válida de JAIRRESTAURA SELLER IA.');
  }
  return {
    ...createInitialState(),
    ...parsed,
  };
}
