/**
 * The slice of expo-sqlite's SQLiteDatabase that the storage code uses. Depending on this
 * instead of SQLiteDatabase directly lets tests run the same SQL on Node's built-in SQLite.
 * expo-sqlite's SQLiteDatabase satisfies it as-is (checked by the typecheck in src/app/_layout.tsx).
 */
export type BindValue = string | number | null;

export interface Db {
  execAsync(source: string): Promise<void>;
  runAsync(source: string, params: BindValue[]): Promise<{ changes: number; lastInsertRowId: number }>;
  getFirstAsync<T>(source: string, params: BindValue[]): Promise<T | null>;
  getAllAsync<T>(source: string, params: BindValue[]): Promise<T[]>;
  withTransactionAsync(task: () => Promise<void>): Promise<void>;
}
