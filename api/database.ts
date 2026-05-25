import sqlite3 from 'sqlite3';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const dbPath = path.join(__dirname, '../dune-simulator.db');

const db = new sqlite3.Database(dbPath, (err) => {
  if (err) {
    console.error('Error opening database:', err);
  } else {
    console.log('Connected to SQLite database');
    initializeDatabase();
  }
});

function initializeDatabase() {
  db.serialize(() => {
    db.run(`
      CREATE TABLE IF NOT EXISTS environment_params (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        wind_direction REAL NOT NULL,
        wind_speed REAL NOT NULL,
        sand_amount REAL NOT NULL,
        erosion_rate REAL NOT NULL,
        deposition_rate REAL NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);

    db.run(`
      CREATE TABLE IF NOT EXISTS terrain_snapshots (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        params_json TEXT NOT NULL,
        simulation_time REAL NOT NULL,
        chunk_count INTEGER DEFAULT 0,
        is_compressed INTEGER DEFAULT 0,
        data_hash TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
      )
    `);

    db.run(`
      CREATE TABLE IF NOT EXISTS terrain_chunks (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        snapshot_id INTEGER NOT NULL,
        chunk_index INTEGER NOT NULL,
        chunk_data BLOB NOT NULL,
        row_start INTEGER NOT NULL,
        row_end INTEGER NOT NULL,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (snapshot_id) REFERENCES terrain_snapshots(id) ON DELETE CASCADE
      )
    `);

    db.run(`CREATE INDEX IF NOT EXISTS idx_snapshots_created ON terrain_snapshots(created_at)`);
    db.run(`CREATE INDEX IF NOT EXISTS idx_snapshots_compressed ON terrain_snapshots(is_compressed)`);
    db.run(`CREATE INDEX IF NOT EXISTS idx_chunks_snapshot ON terrain_chunks(snapshot_id)`);
    db.run(`CREATE UNIQUE INDEX IF NOT EXISTS idx_chunks_snapshot_index ON terrain_chunks(snapshot_id, chunk_index)`);

    migrateExistingData();
  });
}

function migrateExistingData() {
  db.all(`PRAGMA table_info(terrain_snapshots)`, (err, rows: any[]) => {
    if (!err) {
      const hasChunkCount = rows.some(r => r.name === 'chunk_count');
      const hasDataHash = rows.some(r => r.name === 'data_hash');
      
      if (!hasChunkCount) {
        db.run(`ALTER TABLE terrain_snapshots ADD COLUMN chunk_count INTEGER DEFAULT 0`, (err) => {
          if (!err) console.log('Added chunk_count column');
        });
      }
      if (!hasDataHash) {
        db.run(`ALTER TABLE terrain_snapshots ADD COLUMN data_hash TEXT`, (err) => {
          if (!err) console.log('Added data_hash column');
        });
      }
    }
  });
}

export const database = {
  run: (sql: string, params: any[] = []): Promise<{ lastID: number }> => {
    return new Promise((resolve, reject) => {
      db.run(sql, params, function (err) {
        if (err) reject(err);
        else resolve({ lastID: this.lastID });
      });
    });
  },

  get: <T = any>(sql: string, params: any[] = []): Promise<T | undefined> => {
    return new Promise((resolve, reject) => {
      db.get(sql, params, (err, row) => {
        if (err) reject(err);
        else resolve(row as T);
      });
    });
  },

  all: <T = any>(sql: string, params: any[] = []): Promise<T[]> => {
    return new Promise((resolve, reject) => {
      db.all(sql, params, (err, rows) => {
        if (err) reject(err);
        else resolve(rows as T[]);
      });
    });
  },

  transaction: <T>(callback: (db: sqlite3.Database) => Promise<T>): Promise<T> => {
    return new Promise((resolve, reject) => {
      db.serialize(async () => {
        db.run('BEGIN TRANSACTION');
        try {
          const result = await callback(db);
          db.run('COMMIT');
          resolve(result);
        } catch (err) {
          db.run('ROLLBACK');
          reject(err);
        }
      });
    });
  }
};
