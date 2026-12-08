import type { MlClassDef, MlMissionId, MlSampleItem } from './kidsMlEngine.ts';
import type { TfjsArchitectureMode } from './tfjsKidsClassifier.ts';

const DB_NAME = 'coderkids_ai_studio_v1';
const DB_VERSION = 1;
const STORE_NAME = 'workspace';
const WORKSPACE_KEY = 'current';
const BRIDGE_KEY = 'bridge_active_model';

export interface KidsAiWorkspaceSnapshot {
  missionId: MlMissionId;
  classes: MlClassDef[];
  samples: MlSampleItem[];
  architecture: TfjsArchitectureMode;
  epochs: number;
  learningRate: number;
  modelBundleJson: string | null;
  updatedAt: number;
}

function isIndexedDbAvailable(): boolean {
  try {
    return typeof indexedDB !== 'undefined';
  } catch {
    return false;
  }
}

function openWorkspaceDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (!isIndexedDbAvailable()) {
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

async function idbGet<T>(key: string): Promise<T | null> {
  if (!isIndexedDbAvailable()) return null;
  let db: IDBDatabase | null = null;
  try {
    db = await openWorkspaceDb();
    return await new Promise<T | null>((resolve, reject) => {
      const tx = db!.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(key);
      req.onsuccess = () => resolve((req.result as T | undefined) ?? null);
      req.onerror = () => reject(req.error || new Error('IndexedDB get error'));
    });
  } catch {
    return null;
  } finally {
    try {
      db?.close();
    } catch {
      // ignore close errors
    }
  }
}

async function idbSet<T>(key: string, value: T): Promise<boolean> {
  if (!isIndexedDbAvailable()) return false;
  let db: IDBDatabase | null = null;
  try {
    db = await openWorkspaceDb();
    return await new Promise<boolean>((resolve, reject) => {
      const tx = db!.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.put(value, key);
      req.onsuccess = () => resolve(true);
      req.onerror = () => reject(req.error || new Error('IndexedDB put error'));
    });
  } catch {
    return false;
  } finally {
    try {
      db?.close();
    } catch {
      // ignore close errors
    }
  }
}

async function idbDelete(key: string): Promise<boolean> {
  if (!isIndexedDbAvailable()) return false;
  let db: IDBDatabase | null = null;
  try {
    db = await openWorkspaceDb();
    return await new Promise<boolean>((resolve, reject) => {
      const tx = db!.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.delete(key);
      req.onsuccess = () => resolve(true);
      req.onerror = () => reject(req.error || new Error('IndexedDB delete error'));
    });
  } catch {
    return false;
  } finally {
    try {
      db?.close();
    } catch {
      // ignore close errors
    }
  }
}

export async function saveKidsAiWorkspace(
  snapshot: KidsAiWorkspaceSnapshot
): Promise<boolean> {
  const safeSnapshot: KidsAiWorkspaceSnapshot = {
    missionId: snapshot.missionId,
    classes: snapshot.classes.map((c) => ({ ...c })),
    samples: snapshot.samples.slice(0, 120).map((s) => ({
      ...s,
      features: [...s.features],
    })),
    architecture: snapshot.architecture,
    epochs: snapshot.epochs,
    learningRate: snapshot.learningRate,
    modelBundleJson: snapshot.modelBundleJson,
    updatedAt: snapshot.updatedAt || Date.now(),
  };
  return idbSet(WORKSPACE_KEY, safeSnapshot);
}

export async function loadKidsAiWorkspace(): Promise<KidsAiWorkspaceSnapshot | null> {
  const raw = await idbGet<KidsAiWorkspaceSnapshot>(WORKSPACE_KEY);
  if (!raw || typeof raw !== 'object') return null;
  if (!Array.isArray(raw.classes) || raw.classes.length < 2 || !Array.isArray(raw.samples)) {
    return null;
  }
  return raw;
}

export async function clearKidsAiWorkspace(): Promise<boolean> {
  return idbDelete(WORKSPACE_KEY);
}

export async function saveAiBridgeBundleToDb(modelBundleJson: string): Promise<boolean> {
  return idbSet(BRIDGE_KEY, modelBundleJson);
}

export async function loadAiBridgeBundleFromDb(): Promise<string | null> {
  const res = await idbGet<string>(BRIDGE_KEY);
  return typeof res === 'string' && res.length > 0 ? res : null;
}

export async function clearAiBridgeBundleFromDb(): Promise<boolean> {
  return idbDelete(BRIDGE_KEY);
}
