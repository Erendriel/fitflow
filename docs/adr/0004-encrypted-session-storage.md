# ADR 0004: Encrypted auth session storage

**Status:** accepted · 2026-12-10

## Context
`supabase-js` persists the auth session (access token, refresh token, user object) through a pluggable storage adapter. The tokens must not sit in plain text on the device. `expo-secure-store` (Keychain / Keystore) is the obvious home, but Supabase session JSON can exceed the size SecureStore accepts for a single value, which breaks sign-in persistence. Plain `AsyncStorage`-style storage is unencrypted.

## Decision
[`encrypted-storage.ts`](../../src/infrastructure/supabase/encrypted-storage.ts) implements the adapter:

- **setItem:** generate a fresh 256-bit key with `AESEncryptionKey.generate()` from `expo-crypto`, encrypt the value with AES-GCM (`aesEncryptAsync`), store the key (hex) in SecureStore and the sealed data (base64, combined IV + ciphertext + tag) in `expo-sqlite/kv-store`.
- **getItem:** read both, decrypt, return the plain value. If decryption fails (key and data out of sync, for example after a backup restore), delete both and return `null`, so the user signs in again instead of the app crashing.
- **removeItem:** delete both.

The client in [`client.ts`](../../src/infrastructure/supabase/client.ts) uses this adapter with `persistSession: true`, PKCE flow, and token auto-refresh only while the app is in the foreground.

`expo-crypto` in SDK 58 provides AES-GCM, so no extra dependency (such as `aes-js`) was needed.

## Consequences
- Only a small key lives in SecureStore; the size limit no longer applies to the session.
- Data at rest in SQLite is unreadable without the Keychain/Keystore entry.
- A new key per write means a session refresh rewrites both stores; the cost is negligible at token-refresh frequency.
- The adapter depends on native modules, so it is not exercised by the Node integration tests (they pass an in-memory storage to their own client).
