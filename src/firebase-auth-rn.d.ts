// O build React Native de @firebase/auth exporta getReactNativePersistence,
// mas os tipos públicos de `firebase/auth` não. Metro resolve o build RN em runtime.
import type { Persistence } from 'firebase/auth';

declare module 'firebase/auth' {
  export function getReactNativePersistence(storage: {
    getItem(key: string): Promise<string | null>;
    setItem(key: string, value: string): Promise<void>;
    removeItem(key: string): Promise<void>;
  }): Persistence;
}
