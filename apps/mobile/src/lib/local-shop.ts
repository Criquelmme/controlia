import {
  applyCommand,
  emptyShop,
  normalizeShop,
  type Command,
  type Shop,
} from '@controlia/domain';
import * as SQLite from 'expo-sqlite';

/**
 * Base de datos local de la app.
 *
 * La tienda se guarda como un único documento JSON por propietario, igual que
 * en Supabase, y las reglas se aplican en el dispositivo con `applyCommand`.
 * Los proveedores viven en la nube: aquí solo guardamos su espejo para poder
 * validar producto/pedido/encargo sin conexión.
 */
const db = SQLite.openDatabaseSync('controlia.db');

db.execSync(`
  PRAGMA journal_mode = WAL;
  CREATE TABLE IF NOT EXISTS shop (
    owner TEXT PRIMARY KEY NOT NULL,
    version INTEGER NOT NULL,
    data TEXT NOT NULL,
    seeded INTEGER NOT NULL DEFAULT 0,
    updated_at TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS commands (
    id TEXT PRIMARY KEY NOT NULL,
    owner TEXT NOT NULL,
    kind TEXT NOT NULL,
    payload TEXT NOT NULL,
    created_at TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS commands_owner ON commands (owner, created_at);
  CREATE TABLE IF NOT EXISTS photos (
    id TEXT PRIMARY KEY NOT NULL,
    owner TEXT NOT NULL,
    kind TEXT NOT NULL,
    entity_id TEXT,
    local_uri TEXT,
    base64 TEXT,
    mime TEXT NOT NULL DEFAULT 'image/jpeg',
    created_at TEXT NOT NULL,
    synced INTEGER NOT NULL DEFAULT 0
  );
  CREATE INDEX IF NOT EXISTS photos_owner ON photos (owner, created_at);
  CREATE INDEX IF NOT EXISTS photos_entity ON photos (owner, kind, entity_id);
`);

type ShopRow = { version: number; data: string; seeded: number };

export type LocalShop = { version: number; shop: Shop };

function readRow(owner: string): ShopRow | null {
  return (
    db.getFirstSync<ShopRow>(
      'SELECT version, data, seeded FROM shop WHERE owner = ?',
      [owner],
    ) ?? null
  );
}

function writeRow(
  owner: string,
  version: number,
  shop: Shop,
  seeded: boolean,
): void {
  db.runSync(
    `INSERT INTO shop (owner, version, data, seeded, updated_at)
     VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(owner) DO UPDATE SET
       version = excluded.version,
       data = excluded.data,
       seeded = excluded.seeded,
       updated_at = excluded.updated_at`,
    [owner, version, JSON.stringify(shop), seeded ? 1 : 0, new Date().toISOString()],
  );
}

export function readLocalShop(owner: string): LocalShop | null {
  const row = readRow(owner);
  if (!row) return null;
  try {
    return {
      version: row.version,
      shop: normalizeShop(JSON.parse(row.data) as Shop),
    };
  } catch {
    return null;
  }
}

export function hasLocalShop(owner: string): boolean {
  return readRow(owner) !== null;
}

export function isSeeded(owner: string): boolean {
  return readRow(owner)?.seeded === 1;
}

/** Crea la tienda local con los datos remotos (o vacía si no hay conexión). */
export function seedLocalShop(
  owner: string,
  shop: Shop,
  version: number,
  seeded = true,
): LocalShop {
  const normalized = normalizeShop(shop);
  writeRow(owner, version, normalized, seeded);
  return { version, shop: normalized };
}

/** Marca la tienda local como no sembrada para reintentar la importación. */
export function markUnseeded(owner: string): void {
  db.runSync('UPDATE shop SET seeded = 0 WHERE owner = ?', [owner]);
}

export function applyLocalCommand(owner: string, command: Command): LocalShop {
  let result: LocalShop = { version: 0, shop: emptyShop() };
  db.withTransactionSync(() => {
    const current = readLocalShop(owner) ?? { version: 0, shop: emptyShop() };
    const next = applyCommand(current.shop, command);
    if (next === current.shop) {
      result = current;
      return;
    }
    const version = current.version + 1;
    const row = readRow(owner);
    writeRow(owner, version, next, row?.seeded === 1);
    db.runSync(
      `INSERT OR IGNORE INTO commands (id, owner, kind, payload, created_at)
       VALUES (?, ?, ?, ?, ?)`,
      [
        command.id,
        owner,
        command.kind,
        JSON.stringify(command.payload),
        new Date().toISOString(),
      ],
    );
    result = { version, shop: next };
  });
  return result;
}

export type PhotoKind = 'product' | 'supplier';

export type LocalPhoto = {
  id: string;
  owner: string;
  kind: PhotoKind;
  entityId: string | null;
  localUri: string | null;
  base64: string | null;
  mime: string;
  createdAt: string;
  synced: boolean;
};

/**
 * Registra una foto tomada de un producto o proveedor.
 * Guarda SIEMPRE una copia local del archivo y, además, el contenido en base64.
 */
export function recordPhoto(photo: Omit<LocalPhoto, 'synced'> & { synced?: boolean }): void {
  db.runSync(
    `INSERT OR IGNORE INTO photos (id, owner, kind, entity_id, local_uri, base64, mime, created_at, synced)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      photo.id,
      photo.owner,
      photo.kind,
      photo.entityId,
      photo.localUri,
      photo.base64,
      photo.mime,
      photo.createdAt,
      photo.synced ? 1 : 0,
    ],
  );
}

/** Fotos locales guardadas, opcionalmente filtradas por tipo y entidad. */
export function listPhotos(
  owner: string,
  kind?: PhotoKind,
  entityId?: string,
): LocalPhoto[] {
  const clauses = ['owner = ?'];
  const args: (string | null)[] = [owner];
  if (kind) {
    clauses.push('kind = ?');
    args.push(kind);
  }
  if (entityId !== undefined) {
    clauses.push('entity_id IS ?');
    args.push(entityId);
  }
  const rows = db.getAllSync<{
    id: string;
    owner: string;
    kind: PhotoKind;
    entity_id: string | null;
    local_uri: string | null;
    base64: string | null;
    mime: string;
    created_at: string;
    synced: number;
  }>(
    `SELECT id, owner, kind, entity_id, local_uri, base64, mime, created_at, synced
     FROM photos WHERE ${clauses.join(' AND ')} ORDER BY created_at DESC, id`,
    args,
  );
  return rows.map((row) => ({
    id: row.id,
    owner: row.owner,
    kind: row.kind,
    entityId: row.entity_id,
    localUri: row.local_uri,
    base64: row.base64,
    mime: row.mime,
    createdAt: row.created_at,
    synced: row.synced === 1,
  }));
}

/** Fotos locales aún no sincronizadas al servidor (con base64). */
export function listUnsyncedPhotos(owner: string): LocalPhoto[] {
  const rows = db.getAllSync<{
    id: string;
    owner: string;
    kind: PhotoKind;
    entity_id: string | null;
    local_uri: string | null;
    base64: string | null;
    mime: string;
    created_at: string;
    synced: number;
  }>(
    `SELECT id, owner, kind, entity_id, local_uri, base64, mime, created_at, synced
     FROM photos WHERE owner = ? AND synced = 0 AND base64 IS NOT NULL
     ORDER BY created_at, id`,
    [owner],
  );
  return rows.map((row) => ({
    id: row.id,
    owner: row.owner,
    kind: row.kind,
    entityId: row.entity_id,
    localUri: row.local_uri,
    base64: row.base64,
    mime: row.mime,
    createdAt: row.created_at,
    synced: row.synced === 1,
  }));
}

/** Marca una foto como sincronizada en el servidor. */
export function markPhotoSynced(id: string): void {
  db.runSync('UPDATE photos SET synced = 1 WHERE id = ?', [id]);
}

/** Asocia una foto con la entidad (producto/proveedor) una vez que tiene id. */
export function updatePhotoEntity(id: string, entityId: string): void {
  db.runSync('UPDATE photos SET entity_id = ? WHERE id = ?', [entityId, id]);
}

/** Comandos locales pendientes de subir al servidor, en orden. */
export function pendingCommands(owner: string): Command[] {
  const rows = db.getAllSync<{ id: string; kind: string; payload: string }>(
    'SELECT id, kind, payload FROM commands WHERE owner = ? ORDER BY created_at, id',
    [owner],
  );
  return rows.map((row) => ({
    id: row.id,
    kind: row.kind,
    payload: JSON.parse(row.payload) as Record<string, unknown>,
  }));
}

/**
 * Borra todos los datos locales del dueño: documento, comandos pendientes y
 * fotos. Se usa al reiniciar la app.
 */
export function resetLocalShop(owner: string): void {
  db.withTransactionSync(() => {
    db.runSync('DELETE FROM commands WHERE owner = ?', [owner]);
    db.runSync('DELETE FROM photos WHERE owner = ?', [owner]);
    db.runSync('DELETE FROM shop WHERE owner = ?', [owner]);
  });
}

export function ackCommands(owner: string, ids: string[]): void {
  if (!ids.length) return;
  const placeholders = ids.map(() => '?').join(',');
  db.runSync(`DELETE FROM commands WHERE owner = ? AND id IN (${placeholders})`, [
    owner,
    ...ids,
  ]);
}

/**
 * Reemplaza el documento local con el snapshot autoritativo del servidor y
 * reaplica los comandos creados mientras se sincronizaba.
 */
export function replaceFromServer(
  owner: string,
  version: number,
  shop: Shop,
  reapply: Command[] = [],
): LocalShop {
  let result: LocalShop = { version, shop: normalizeShop(shop) };
  db.withTransactionSync(() => {
    let next = normalizeShop(shop);
    for (const command of reapply) next = applyCommand(next, command);
    writeRow(owner, version, next, true);
    result = { version, shop: next };
  });
  return result;
}

/** Reemplaza el espejo local de proveedores con el que devolvió la nube. */
export function mergeCloudSuppliers(
  owner: string,
  suppliers: Shop['suppliers'],
): LocalShop {
  let result: LocalShop = { version: 0, shop: emptyShop() };
  db.withTransactionSync(() => {
    const current = readLocalShop(owner) ?? { version: 0, shop: emptyShop() };
    if (JSON.stringify(current.shop.suppliers) === JSON.stringify(suppliers)) {
      result = current;
      return;
    }
    const version = current.version + 1;
    const next = { ...current.shop, suppliers };
    writeRow(owner, version, next, isSeeded(owner));
    result = { version, shop: next };
  });
  return result;
}
