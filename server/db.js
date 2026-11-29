import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

export function createDatabase(dbPath = process.env.DB_PATH || './data/survey.sqlite') {
  if (dbPath !== ':memory:') {
    const dir = path.dirname(path.resolve(dbPath));
    fs.mkdirSync(dir, { recursive: true });
  }

  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA foreign_keys = ON;');

  db.exec(`
    CREATE TABLE IF NOT EXISTS submissions (
      id TEXT PRIMARY KEY,
      survey_id TEXT NOT NULL,
      roll_number_norm TEXT NOT NULL,
      respondent_name TEXT,
      device_id TEXT NOT NULL,
      answers_json TEXT NOT NULL,
      completion_time_ms INTEGER NOT NULL,
      status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'revoked')),
      created_at TEXT NOT NULL,
      revoked_at TEXT,
      revocation_reason TEXT
    );

    CREATE UNIQUE INDEX IF NOT EXISTS idx_active_roll_number
      ON submissions (roll_number_norm)
      WHERE status = 'active';

    CREATE UNIQUE INDEX IF NOT EXISTS idx_active_device_id
      ON submissions (device_id)
      WHERE status = 'active';

    CREATE TABLE IF NOT EXISTS admin_auth_state (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      failed_attempts INTEGER NOT NULL DEFAULT 0,
      locked_until INTEGER
    );

    INSERT OR IGNORE INTO admin_auth_state (id, failed_attempts, locked_until)
    VALUES (1, 0, NULL);

    CREATE TABLE IF NOT EXISTS audit_log (
      id TEXT PRIMARY KEY,
      submission_id TEXT NOT NULL,
      roll_number_norm TEXT NOT NULL,
      action TEXT NOT NULL CHECK (action IN ('revoked', 'restored')),
      reason TEXT,
      created_at TEXT NOT NULL
    );
  `);

  return db;
}

export function normalizeRollNumber(raw) {
  if (typeof raw !== 'string') return '';
  return raw.trim().replace(/\s+/g, '').toUpperCase();
}
