import Database from 'better-sqlite3';
import path from 'path';
import fs from 'fs';

export function createDb(dbPath: string): Database.Database {
  const dir = path.dirname(dbPath);
  if (dbPath !== ':memory:' && !fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

  const db = new Database(dbPath);
  db.pragma('journal_mode = WAL');

  db.exec(`
    CREATE TABLE IF NOT EXISTS orders (
      id              INTEGER PRIMARY KEY AUTOINCREMENT,
      idempotency_key TEXT NOT NULL UNIQUE,
      product_name    TEXT NOT NULL,
      quantity        INTEGER NOT NULL,
      status          TEXT NOT NULL DEFAULT 'CONFIRMED',
      created_at      INTEGER NOT NULL
    );
  `);

  return db;
}