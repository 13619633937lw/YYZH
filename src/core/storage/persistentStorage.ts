import { hardwareBridge } from '../bridge/OhosBridge';

/**
 * Robust storage wrapper. 
 * Uses localStorage for fast Web access, but can sync to Native Preferences 
 * for persistence across app updates/reinstalls on the embedded board.
 */
class PersistentStorage {
  private prefix: string = 'sky_gcs_';

  public set(key: string, value: any): void {
    try {
      const jsonValue = JSON.stringify(value);
      const fullKey = this.prefix + key;
      
      localStorage.setItem(fullKey, jsonValue);
      
      // Sync to Native layer for backup
      hardwareBridge.send('SYSTEM_LOG', { 
        event: 'STORAGE_SYNC', 
        key: fullKey, 
        value: jsonValue 
      });
    } catch (e) {
      console.error('Storage Write Failed', e);
    }
  }

  public get<T>(key: string, defaultValue: T): T {
    try {
      const fullKey = this.prefix + key;
      const item = localStorage.getItem(fullKey);
      return item ? JSON.parse(item) : defaultValue;
    } catch (e) {
      console.error('Storage Read Failed', e);
      return defaultValue;
    }
  }

  public remove(key: string): void {
    localStorage.removeItem(this.prefix + key);
  }

  public clear(): void {
    localStorage.clear();
  }
}

export const storage = new PersistentStorage();
