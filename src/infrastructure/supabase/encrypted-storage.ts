import { AESEncryptionKey, AESSealedData, aesDecryptAsync, aesEncryptAsync } from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';
import Storage from 'expo-sqlite/kv-store';

// Supabase sessions can exceed SecureStore's value size limit, so the session is
// AES-GCM encrypted into the SQLite kv store and only the 256-bit key lives in
// SecureStore (Keychain / Keystore). A fresh key is generated on every write.
const keyName = (name: string) => `enc-key.${name.replace(/[^A-Za-z0-9._-]/g, '_')}`;

// AES input must be bytes or base64; encodeURIComponent makes any UTF-8 text ASCII-safe for btoa.
const toBase64 = (s: string) => btoa(encodeURIComponent(s));
const fromBase64 = (b64: string) => decodeURIComponent(atob(b64));

export const encryptedStorage = {
  async getItem(name: string): Promise<string | null> {
    const [hexKey, sealed] = await Promise.all([
      SecureStore.getItemAsync(keyName(name)),
      Storage.getItemAsync(name),
    ]);
    if (!hexKey || !sealed) return null;
    try {
      const key = await AESEncryptionKey.import(hexKey, 'hex');
      const plain = await aesDecryptAsync(AESSealedData.fromCombined(sealed), key, { output: 'base64' });
      return fromBase64(plain);
    } catch {
      // Key and data out of sync (e.g. restored backup): drop both so the user signs in again.
      await this.removeItem(name);
      return null;
    }
  },

  async setItem(name: string, value: string): Promise<void> {
    const key = await AESEncryptionKey.generate();
    const sealed = await aesEncryptAsync(toBase64(value), key);
    await SecureStore.setItemAsync(keyName(name), await key.encoded('hex'));
    await Storage.setItemAsync(name, await sealed.combined('base64'));
  },

  async removeItem(name: string): Promise<void> {
    await Promise.all([SecureStore.deleteItemAsync(keyName(name)), Storage.removeItemAsync(name)]);
  },
};
