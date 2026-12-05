import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';

const DATA_DIR = path.join(process.cwd(), 'data');
const DB_PATH = process.env.JEEL_DB || path.join(DATA_DIR, 'jeel.db');
fs.mkdirSync(DATA_DIR, { recursive: true });

declare global {
  // eslint-disable-next-line no-var
  var __jeelDB: DatabaseSync | undefined;
}

function openDb(): DatabaseSync {
  const db = new DatabaseSync(DB_PATH);
  db.exec('PRAGMA foreign_keys = ON;');
  db.exec('PRAGMA journal_mode = WAL;');
  const schema = fs.readFileSync(path.join(process.cwd(), 'src/lib/schema.sql'), 'utf8');
  db.exec(schema);
  migrate(db);
  return db;
}

function migrate(db: InstanceType<typeof DatabaseSync>) {
  // ترقيمات خفيفة لقواعد بيانات سابقة الإنشاء
  const hasCol = db.prepare("SELECT COUNT(*) c FROM pragma_table_info('audio_records') WHERE name = 'created_at'").get() as { c: number } | undefined;
  if (!hasCol || !hasCol.c) {
    // لا يدعم قيمًا افتراضية غير ثابتة في ADD COLUMN — نضيف العمود ثم نملأه
    db.exec("ALTER TABLE audio_records ADD COLUMN created_at TEXT");
    db.exec("UPDATE audio_records SET created_at = datetime('now') WHERE created_at IS NULL");
  }
}
export const db = globalThis.__jeelDB ?? openDb();
globalThis.__jeelDB = db;

export function query<T = Record<string, unknown>>(sql: string, params: readonly unknown[] = []): T[] {
  const rows = db.prepare(sql).all(...(params as never[])) as T[];
  // node:sqlite يعيد كائنات بـ null prototype — تُحوَّل لكائنات عادية لتمريرها لمكونات العميل
  return rows.map((r) => ({ ...(r as object) })) as T[];
}
export function get<T = Record<string, unknown>>(sql: string, params: readonly unknown[] = []): T | undefined {
  const row = db.prepare(sql).get(...(params as never[])) as T | undefined;
  return row ? ({ ...(row as object) } as T) : undefined;
}
export function run(sql: string, params: readonly unknown[] = []): { changes: number; lastInsertRowid: number } {
  const r = db.prepare(sql).run(...(params as never[]));
  return { changes: Number(r.changes), lastInsertRowid: Number(r.lastInsertRowid) };
}
export function tx<T>(fn: () => T): T {
  db.exec('BEGIN');
  try {
    const out = fn();
    db.exec('COMMIT');
    return out;
  } catch (e) {
    db.exec('ROLLBACK');
    throw e;
  }
}
export function setting(key: string, fallback = ''): string {
  const row = get<{ value: string }>('SELECT value FROM institution_settings WHERE key = ?', [key]);
  return row?.value ?? fallback;
}
export function setSetting(key: string, value: string) {
  run('INSERT INTO institution_settings(key, value) VALUES(?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value', [key, value]);
}
export function settings(): Record<string, string> {
  const rows = query<{ key: string; value: string }>('SELECT key, value FROM institution_settings');
  return Object.fromEntries(rows.map((r) => [r.key, r.value]));
}
