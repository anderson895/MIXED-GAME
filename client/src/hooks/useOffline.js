import { useState, useEffect } from 'react';
import offlineStorage from '../utils/offlineStorage';

export const useOffline = () => {
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [isStorageReady, setIsStorageReady] = useState(false);
  const [pendingSync, setPendingSync] = useState([]);

  useEffect(() => {
    // Initialize offline storage
    const initStorage = async () => {
      try {
        await offlineStorage.init();
        setIsStorageReady(true);

      } catch (error) {
        console.error('Failed to initialize offline storage:', error);
      }
    };

    initStorage();

    // Set up online/offline listeners
    const handleOnline = () => {
      setIsOnline(true);
      syncPendingData();
    };

    const handleOffline = () => {
      setIsOnline(false);
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    // Register service worker
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js')
        .then((registration) => {

        })
        .catch((error) => {
          console.error('Service Worker registration failed:', error);
        });
    }

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const syncPendingData = async () => {
    if (!isStorageReady) return;

    try {
      const unsyncedResults = await offlineStorage.getUnsyncedMatchResults();
      setPendingSync(unsyncedResults);

      // Sync each unsynced result
      for (const result of unsyncedResults) {
        try {
          // Attempt to sync with server
          const response = await fetch('/api/matches/result', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${localStorage.getItem('accessToken')}`
            },
            body: JSON.stringify(result.data)
          });

          if (response.ok) {
            await offlineStorage.markMatchResultSynced(result.id);
            setPendingSync(prev => prev.filter(item => item.id !== result.id));
          }
        } catch (error) {
          console.error('Failed to sync match result:', error);
        }
      }
    } catch (error) {
      console.error('Failed to sync pending data:', error);
    }
  };

  const saveOffline = async (type, data) => {
    if (!isStorageReady) {
      throw new Error('Offline storage not ready');
    }

    try {
      switch (type) {
        case 'game':
          await offlineStorage.saveGame(data);
          break;
        case 'userData':
          await offlineStorage.saveUserData(data);
          break;
        case 'matchResult':
          await offlineStorage.saveMatchResult(data);
          break;
        case 'trivia':
          await offlineStorage.saveTrivia(data);
          break;
        case 'asset':
          await offlineStorage.saveAsset(data);
          break;
        default:
          throw new Error(`Unknown offline data type: ${type}`);
      }
    } catch (error) {
      console.error(`Failed to save ${type} offline:`, error);
      throw error;
    }
  };

  const getOffline = async (type, id) => {
    if (!isStorageReady) {
      return null;
    }

    try {
      switch (type) {
        case 'game':
          return await offlineStorage.getGame(id);
        case 'userData':
          return await offlineStorage.getUserData(id);
        case 'trivia':
          return await offlineStorage.getTrivia(id);
        case 'asset':
          return await offlineStorage.getAsset(id);
        default:
          throw new Error(`Unknown offline data type: ${type}`);
      }
    } catch (error) {
      console.error(`Failed to get ${type} from offline storage:`, error);
      return null;
    }
  };

  const getAllOffline = async (type) => {
    if (!isStorageReady) {
      return [];
    }

    try {
      switch (type) {
        case 'games':
          return await offlineStorage.getAllGames();
        case 'trivia':
          return await offlineStorage.getTrivia();
        default:
          throw new Error(`Unknown offline data type: ${type}`);
      }
    } catch (error) {
      console.error(`Failed to get all ${type} from offline storage:`, error);
      return [];
    }
  };

  const clearOfflineCache = async () => {
    if (!isStorageReady) {
      throw new Error('Offline storage not ready');
    }

    try {
      await offlineStorage.clearCache();
    } catch (error) {
      console.error('Failed to clear offline cache:', error);
      throw error;
    }
  };

  const getCacheSize = async () => {
    if (!isStorageReady) {
      return 0;
    }

    try {
      return await offlineStorage.getCacheSize();
    } catch (error) {
      console.error('Failed to get cache size:', error);
      return 0;
    }
  };

  return {
    isOnline,
    isStorageReady,
    pendingSync,
    saveOffline,
    getOffline,
    getAllOffline,
    clearOfflineCache,
    getCacheSize,
    syncPendingData
  };
};
