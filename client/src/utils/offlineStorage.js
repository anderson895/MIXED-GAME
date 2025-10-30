// Offline storage utilities using IndexedDB
class OfflineStorage {
  constructor() {
    this.dbName = 'SariLaroDB';
    this.dbVersion = 1;
    this.db = null;
  }

  async init() {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(this.dbName, this.dbVersion);

      request.onerror = () => {
        reject(request.error);
      };

      request.onsuccess = () => {
        this.db = request.result;
        resolve(this.db);
      };

      request.onupgradeneeded = (event) => {
        const db = event.target.result;

        // Create object stores
        if (!db.objectStoreNames.contains('games')) {
          const gamesStore = db.createObjectStore('games', { keyPath: 'id' });
          gamesStore.createIndex('name', 'name', { unique: true });
        }

        if (!db.objectStoreNames.contains('userData')) {
          const userStore = db.createObjectStore('userData', { keyPath: 'id' });
          userStore.createIndex('userId', 'userId', { unique: false });
        }

        if (!db.objectStoreNames.contains('matchResults')) {
          const matchStore = db.createObjectStore('matchResults', { keyPath: 'id', autoIncrement: true });
          matchStore.createIndex('userId', 'userId', { unique: false });
          matchStore.createIndex('gameId', 'gameId', { unique: false });
        }

        if (!db.objectStoreNames.contains('trivia')) {
          const triviaStore = db.createObjectStore('trivia', { keyPath: 'id' });
          triviaStore.createIndex('gameId', 'gameId', { unique: false });
        }

        if (!db.objectStoreNames.contains('assets')) {
          const assetsStore = db.createObjectStore('assets', { keyPath: 'id' });
          assetsStore.createIndex('type', 'type', { unique: false });
        }
      };
    });
  }

  // Game data operations
  async saveGame(gameData) {
    const transaction = this.db.transaction(['games'], 'readwrite');
    const store = transaction.objectStore('games');
    return store.put(gameData);
  }

  async getGame(gameId) {
    const transaction = this.db.transaction(['games'], 'readonly');
    const store = transaction.objectStore('games');
    return store.get(gameId);
  }

  async getAllGames() {
    const transaction = this.db.transaction(['games'], 'readonly');
    const store = transaction.objectStore('games');
    return store.getAll();
  }

  // User data operations
  async saveUserData(userData) {
    const transaction = this.db.transaction(['userData'], 'readwrite');
    const store = transaction.objectStore('userData');
    return store.put(userData);
  }

  async getUserData(userId) {
    const transaction = this.db.transaction(['userData'], 'readonly');
    const store = transaction.objectStore('userData');
    const index = store.index('userId');
    return index.get(userId);
  }

  // Match results operations
  async saveMatchResult(matchResult) {
    const transaction = this.db.transaction(['matchResults'], 'readwrite');
    const store = transaction.objectStore('matchResults');
    return store.add({
      ...matchResult,
      timestamp: Date.now(),
      synced: false
    });
  }

  async getUnsyncedMatchResults() {
    const transaction = this.db.transaction(['matchResults'], 'readonly');
    const store = transaction.objectStore('matchResults');
    const index = store.index('userId');
    return index.getAll();
  }

  async markMatchResultSynced(matchId) {
    const transaction = this.db.transaction(['matchResults'], 'readwrite');
    const store = transaction.objectStore('matchResults');
    const match = await store.get(matchId);
    if (match) {
      match.synced = true;
      return store.put(match);
    }
  }

  // Trivia operations
  async saveTrivia(triviaData) {
    const transaction = this.db.transaction(['trivia'], 'readwrite');
    const store = transaction.objectStore('trivia');
    return store.put(triviaData);
  }

  async getTrivia(gameId) {
    const transaction = this.db.transaction(['trivia'], 'readonly');
    const store = transaction.objectStore('trivia');
    const index = store.index('gameId');
    return index.getAll(gameId);
  }

  // Asset operations
  async saveAsset(assetData) {
    const transaction = this.db.transaction(['assets'], 'readwrite');
    const store = transaction.objectStore('assets');
    return store.put(assetData);
  }

  async getAsset(assetId) {
    const transaction = this.db.transaction(['assets'], 'readonly');
    const store = transaction.objectStore('assets');
    return store.get(assetId);
  }

  async getAssetsByType(type) {
    const transaction = this.db.transaction(['assets'], 'readonly');
    const store = transaction.objectStore('assets');
    const index = store.index('type');
    return index.getAll(type);
  }

  // Cache management
  async clearCache() {
    const stores = ['games', 'userData', 'matchResults', 'trivia', 'assets'];
    const transaction = this.db.transaction(stores, 'readwrite');
    
    for (const storeName of stores) {
      const store = transaction.objectStore(storeName);
      await store.clear();
    }
  }

  async getCacheSize() {
    const stores = ['games', 'userData', 'matchResults', 'trivia', 'assets'];
    let totalSize = 0;

    for (const storeName of stores) {
      const transaction = this.db.transaction([storeName], 'readonly');
      const store = transaction.objectStore(storeName);
      const count = await store.count();
      totalSize += count;
    }

    return totalSize;
  }
}

// Create singleton instance
const offlineStorage = new OfflineStorage();

export default offlineStorage;
