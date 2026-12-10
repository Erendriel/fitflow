# ADR 0001: Offline-first storage with an outbox

**Status:** accepted · 2026-12-09

## Context
People train in gyms with bad signal or outdoors with none. A completed workout must never be lost or block on the network. The backend is Supabase (Postgres + Auth), reached over the network.

## Decision
- SQLite on device (`expo-sqlite`) is the source of truth for user-generated data.
- Each write also inserts a row into an `outbox` table inside the same transaction.
- When the device is online, the outbox is pushed oldest first; a failure stops the flush so the server sees changes in order. Rows are deleted only after the server accepts them.
- Server writes are upserts on client-generated UUIDs, so retrying after a lost response is safe.
- Read-only catalog data (exercises, plans) goes through TanStack Query and is cached in SQLite so it works offline.

## Consequences
- The UI never waits on the network to save.
- Conflicts are last-write-wins per entity for now. Multi-device editing of the same record would need per-field timestamps or CRDTs; not needed while a log is written from one phone.
- Sessions are append-only, so last-write-wins per row never loses user work.
