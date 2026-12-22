/// <reference types="node" />
// Test-only: an in-memory database that behaves like expo-sqlite's SQLiteDatabase for the
// methods we use, backed by Node's built-in SQLite. Lets the real SQL run in Jest.
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';

import type { Db } from './db';

export function openTestDb(): Db & { close(): void } {
  const d = new DatabaseSync(':memory:');
  const plain = <T>(row: unknown) => (row ? ({ ...(row as object) } as T) : null);
  return {
    async execAsync(sql) {
      d.exec(sql);
    },
    async runAsync(sql, params = []) {
      const r = d.prepare(sql).run(...(params as SQLInputValue[]));
      return { changes: Number(r.changes), lastInsertRowId: Number(r.lastInsertRowid) };
    },
    async getFirstAsync<T>(sql: string, params: unknown[] = []) {
      return plain<T>(d.prepare(sql).get(...(params as SQLInputValue[])));
    },
    async getAllAsync<T>(sql: string, params: unknown[] = []) {
      return d.prepare(sql).all(...(params as SQLInputValue[])).map((r: unknown) => plain<T>(r) as T);
    },
    async withTransactionAsync(task) {
      d.exec('BEGIN');
      try {
        await task();
        d.exec('COMMIT');
      } catch (e) {
        d.exec('ROLLBACK');
        throw e;
      }
    },
    close: () => d.close(),
  };
}
