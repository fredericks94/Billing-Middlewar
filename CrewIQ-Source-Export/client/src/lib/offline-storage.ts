const DB_NAME = 'crewiq-offline';
const DB_VERSION = 1;
const STORE_NAME = 'offline-time-entries';

export type SyncStatus = 'pending' | 'synced' | 'error';

export interface OfflineTimeEntry {
  id?: number;
  employeeId: number;
  jobId?: string;
  jobName?: string;
  task?: string;
  clockInTime: string;
  clockOutTime?: string;
  notes?: string;
  breakMinutes?: number;
  gpsLocation?: {
    clockInLat?: number;
    clockInLng?: number;
    clockInAddress?: string;
    clockOutLat?: number;
    clockOutLng?: number;
    clockOutAddress?: string;
  };
  geofenceData?: {
    geofenceStatusIn?: string;
    geofenceDistanceInMeters?: number;
    geofenceStatusOut?: string;
    geofenceDistanceOutMeters?: number;
  };
  syncStatus: SyncStatus;
  syncError?: string;
  createdAt: string;
  updatedAt: string;
}

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onerror = () => {
      reject(new Error('Failed to open IndexedDB'));
    };

    request.onsuccess = () => {
      resolve(request.result);
    };

    request.onupgradeneeded = (event) => {
      const db = (event.target as IDBOpenDBRequest).result;
      
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { 
          keyPath: 'id', 
          autoIncrement: true 
        });
        
        store.createIndex('syncStatus', 'syncStatus', { unique: false });
        store.createIndex('employeeId', 'employeeId', { unique: false });
        store.createIndex('createdAt', 'createdAt', { unique: false });
      }
    };
  });
}

export async function saveOfflineEntry(entry: Omit<OfflineTimeEntry, 'id' | 'createdAt' | 'updatedAt'>): Promise<number> {
  const db = await openDB();
  
  return new Promise((resolve, reject) => {
    const transaction = db.transaction([STORE_NAME], 'readwrite');
    const store = transaction.objectStore(STORE_NAME);
    
    const now = new Date().toISOString();
    const entryWithTimestamps: Omit<OfflineTimeEntry, 'id'> = {
      ...entry,
      createdAt: now,
      updatedAt: now,
    };
    
    const request = store.add(entryWithTimestamps);
    
    request.onsuccess = () => {
      resolve(request.result as number);
    };
    
    request.onerror = () => {
      reject(new Error('Failed to save offline entry'));
    };
    
    transaction.oncomplete = () => {
      db.close();
    };
  });
}

export async function updateOfflineEntry(id: number, updates: Partial<OfflineTimeEntry>): Promise<void> {
  const db = await openDB();
  
  return new Promise((resolve, reject) => {
    const transaction = db.transaction([STORE_NAME], 'readwrite');
    const store = transaction.objectStore(STORE_NAME);
    
    const getRequest = store.get(id);
    
    getRequest.onsuccess = () => {
      const existingEntry = getRequest.result;
      if (!existingEntry) {
        reject(new Error('Entry not found'));
        return;
      }
      
      const updatedEntry = {
        ...existingEntry,
        ...updates,
        updatedAt: new Date().toISOString(),
      };
      
      const putRequest = store.put(updatedEntry);
      
      putRequest.onsuccess = () => {
        resolve();
      };
      
      putRequest.onerror = () => {
        reject(new Error('Failed to update offline entry'));
      };
    };
    
    getRequest.onerror = () => {
      reject(new Error('Failed to get offline entry'));
    };
    
    transaction.oncomplete = () => {
      db.close();
    };
  });
}

export async function getOfflineEntries(filter?: { syncStatus?: SyncStatus; employeeId?: number }): Promise<OfflineTimeEntry[]> {
  const db = await openDB();
  
  return new Promise((resolve, reject) => {
    const transaction = db.transaction([STORE_NAME], 'readonly');
    const store = transaction.objectStore(STORE_NAME);
    
    let request: IDBRequest;
    
    if (filter?.syncStatus) {
      const index = store.index('syncStatus');
      request = index.getAll(filter.syncStatus);
    } else if (filter?.employeeId) {
      const index = store.index('employeeId');
      request = index.getAll(filter.employeeId);
    } else {
      request = store.getAll();
    }
    
    request.onsuccess = () => {
      let results = request.result as OfflineTimeEntry[];
      
      if (filter?.syncStatus && filter?.employeeId) {
        results = results.filter(entry => entry.employeeId === filter.employeeId);
      }
      
      results.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      
      resolve(results);
    };
    
    request.onerror = () => {
      reject(new Error('Failed to get offline entries'));
    };
    
    transaction.oncomplete = () => {
      db.close();
    };
  });
}

export async function getPendingEntries(): Promise<OfflineTimeEntry[]> {
  return getOfflineEntries({ syncStatus: 'pending' });
}

export async function getPendingEntriesCount(): Promise<number> {
  const entries = await getPendingEntries();
  return entries.length;
}

export async function markAsSynced(id: number): Promise<void> {
  await updateOfflineEntry(id, { syncStatus: 'synced' });
}

export async function markAsError(id: number, error: string): Promise<void> {
  await updateOfflineEntry(id, { syncStatus: 'error', syncError: error });
}

export async function deleteEntry(id: number): Promise<void> {
  const db = await openDB();
  
  return new Promise((resolve, reject) => {
    const transaction = db.transaction([STORE_NAME], 'readwrite');
    const store = transaction.objectStore(STORE_NAME);
    
    const request = store.delete(id);
    
    request.onsuccess = () => {
      resolve();
    };
    
    request.onerror = () => {
      reject(new Error('Failed to delete offline entry'));
    };
    
    transaction.oncomplete = () => {
      db.close();
    };
  });
}

export async function deleteSyncedEntries(): Promise<void> {
  const syncedEntries = await getOfflineEntries({ syncStatus: 'synced' });
  
  for (const entry of syncedEntries) {
    if (entry.id) {
      await deleteEntry(entry.id);
    }
  }
}

export async function clearAllEntries(): Promise<void> {
  const db = await openDB();
  
  return new Promise((resolve, reject) => {
    const transaction = db.transaction([STORE_NAME], 'readwrite');
    const store = transaction.objectStore(STORE_NAME);
    
    const request = store.clear();
    
    request.onsuccess = () => {
      resolve();
    };
    
    request.onerror = () => {
      reject(new Error('Failed to clear offline entries'));
    };
    
    transaction.oncomplete = () => {
      db.close();
    };
  });
}
