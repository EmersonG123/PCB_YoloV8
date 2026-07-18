import { InspectionLog, SystemLog, UploadedImage } from '../types';

const DB_NAME = 'PCB_AOI_DATABASE';
const DB_VERSION = 1;

export interface AppDatabase {
  logs: InspectionLog[];
  systemLogs: SystemLog[];
  uploadedImages: UploadedImage[];
}

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onerror = () => {
      console.error('Error opening IndexedDB:', request.error);
      reject(request.error);
    };

    request.onsuccess = () => {
      resolve(request.result);
    };

    request.onupgradeneeded = (event) => {
      const db = request.result;
      
      // Create object store for inspection logs
      if (!db.objectStoreNames.contains('logs')) {
        db.createObjectStore('logs', { keyPath: 'id' });
      }

      // Create object store for system logs
      if (!db.objectStoreNames.contains('systemLogs')) {
        db.createObjectStore('systemLogs', { keyPath: 'id' });
      }

      // Create object store for uploaded images
      if (!db.objectStoreNames.contains('uploadedImages')) {
        db.createObjectStore('uploadedImages', { keyPath: 'id' });
      }
    };
  });
}

// Bulk retrieval of a store's contents
export function getAllFromStore<T>(storeName: 'logs' | 'systemLogs' | 'uploadedImages'): Promise<T[]> {
  return new Promise(async (resolve, reject) => {
    try {
      const db = await openDB();
      const transaction = db.transaction(storeName, 'readonly');
      const store = transaction.objectStore(storeName);
      const request = store.getAll();

      request.onsuccess = () => {
        resolve(request.result as T[]);
      };

      request.onerror = () => {
        reject(request.error);
      };
    } catch (err) {
      reject(err);
    }
  });
}

// Bulk saving to a store
export function saveAllToStore<T>(storeName: 'logs' | 'systemLogs' | 'uploadedImages', items: T[]): Promise<void> {
  return new Promise(async (resolve, reject) => {
    try {
      const db = await openDB();
      const transaction = db.transaction(storeName, 'readwrite');
      const store = transaction.objectStore(storeName);

      // Clear the store first to sync current state
      const clearRequest = store.clear();

      clearRequest.onsuccess = () => {
        if (items.length === 0) {
          resolve();
          return;
        }

        let addedCount = 0;
        let hasError = false;

        items.forEach((item) => {
          const addRequest = store.put(item);
          addRequest.onsuccess = () => {
            addedCount++;
            if (addedCount === items.length && !hasError) {
              resolve();
            }
          };
          addRequest.onerror = () => {
            if (!hasError) {
              hasError = true;
              reject(addRequest.error);
            }
          };
        });
      };

      clearRequest.onerror = () => {
        reject(clearRequest.error);
      };
    } catch (err) {
      reject(err);
    }
  });
}

// Add a single item to a store
export function addToStore<T>(storeName: 'logs' | 'systemLogs' | 'uploadedImages', item: T): Promise<void> {
  return new Promise(async (resolve, reject) => {
    try {
      const db = await openDB();
      const transaction = db.transaction(storeName, 'readwrite');
      const store = transaction.objectStore(storeName);
      const request = store.put(item);

      request.onsuccess = () => {
        resolve();
      };

      request.onerror = () => {
        reject(request.error);
      };
    } catch (err) {
      reject(err);
    }
  });
}

// Delete a single item from a store by key
export function deleteFromStore(storeName: 'logs' | 'systemLogs' | 'uploadedImages', id: string): Promise<void> {
  return new Promise(async (resolve, reject) => {
    try {
      const db = await openDB();
      const transaction = db.transaction(storeName, 'readwrite');
      const store = transaction.objectStore(storeName);
      const request = store.delete(id);

      request.onsuccess = () => {
        resolve();
      };

      request.onerror = () => {
        reject(request.error);
      };
    } catch (err) {
      reject(err);
    }
  });
}

// Clear all stores
export function clearAllStores(): Promise<void> {
  return new Promise(async (resolve, reject) => {
    try {
      const db = await openDB();
      const transaction = db.transaction(['logs', 'systemLogs', 'uploadedImages'], 'readwrite');
      
      const clearLogs = transaction.objectStore('logs').clear();
      const clearSys = transaction.objectStore('systemLogs').clear();
      const clearUploads = transaction.objectStore('uploadedImages').clear();

      let successCount = 0;
      const checkResolve = () => {
        successCount++;
        if (successCount === 3) {
          resolve();
        }
      };

      clearLogs.onsuccess = checkResolve;
      clearSys.onsuccess = checkResolve;
      clearUploads.onsuccess = checkResolve;

      clearLogs.onerror = () => reject(clearLogs.error);
      clearSys.onerror = () => reject(clearSys.error);
      clearUploads.onerror = () => reject(clearUploads.error);
    } catch (err) {
      reject(err);
    }
  });
}
