import { Pool, QueryResultRow } from 'pg';
import { config } from '../config';

export const pool = new Pool({ connectionString: config.databaseUrl, max: 10 });

export async function query<T extends QueryResultRow = any>(text: string, params?: any[]): Promise<T[]> {
  const res = await pool.query<T>(text, params);
  return res.rows;
}

export async function withTransaction<T>(fn: (q: <T2 extends QueryResultRow = any>(text: string, params?: any[]) => Promise<T2[]>) => Promise<T>): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await fn(async (text, params) => (await client.query(text, params)).rows);
    await client.query('COMMIT');
    return result;
  } catch (e) {
    await client.query('ROLLBACK');
    throw e;
  } finally {
    client.release();
  }
}
