import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { mkdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { DatabaseSync, SQLInputValue } from 'node:sqlite';

export type SqlParams = Record<string, SQLInputValue>;

@Injectable()
export class DatabaseService implements OnModuleDestroy {
  private readonly db: DatabaseSync;

  constructor() {
    const path = process.env.DB_PATH || resolve(__dirname, '../../data/app.db');
    if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true });
    this.db = new DatabaseSync(path);
    this.db.exec('PRAGMA foreign_keys = ON');
    this.db.exec(readFileSync(join(__dirname, 'schema.sql'), 'utf8'));
  }

  all<T>(sql: string, params: SqlParams = {}): T[] {
    return this.prepare(sql).all(params).map((row) => ({ ...row }) as T);
  }

  get<T>(sql: string, params: SqlParams = {}): T | undefined {
    return this.all<T>(sql, params)[0];
  }

  /** Возвращает id вставленной строки (для INSERT). */
  run(sql: string, params: SqlParams = {}): number {
    return Number(this.prepare(sql).run(params).lastInsertRowid);
  }

  /** Вложенный вызов выполняется в рамках внешней транзакции. */
  transaction<T>(work: () => T): T {
    if (this.db.isTransaction) return work();
    this.db.exec('BEGIN IMMEDIATE');
    try {
      const result = work();
      this.db.exec('COMMIT');
      return result;
    } catch (error) {
      this.db.exec('ROLLBACK');
      throw error;
    }
  }

  onModuleDestroy(): void {
    this.db.close();
  }

  private prepare(sql: string) {
    const statement = this.db.prepare(sql);
    statement.setAllowUnknownNamedParameters(true);
    return statement;
  }
}
