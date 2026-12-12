import { PGlite } from '@electric-sql/pglite';
import { drizzle as embeddedDrizzle } from 'drizzle-orm/pglite';
import { drizzle as postgresDrizzle } from 'drizzle-orm/node-postgres';
import pg from 'pg';
import { sql, type SQL } from 'drizzle-orm';
import { mkdir, readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
export async function database(dataDir:string,url?:string) {
  await mkdir(dataDir,{recursive:true});
  const client = url ? new pg.Pool({connectionString:url}) : new PGlite(resolve(dataDir,'db'));
  const db = client instanceof pg.Pool ? postgresDrizzle(client) : embeddedDrizzle(client);
  const query = async <T=any>(q:SQL):Promise<T[]> => (await db.execute(q)).rows as T[];
  const migration = await readFile(new URL('../../../migrations/001_initial.sql',import.meta.url),'utf8');
  // 首次迁移可重复执行；后续新增迁移需保持已发布文件不变。
  for(const statement of migration.split(';').map(s=>s.trim()).filter(Boolean))await db.execute(sql.raw(statement));
  return {query,close:()=>client instanceof pg.Pool?client.end():client.close(),mode:url?'PostgreSQL':'PGlite · 本地开发'};
}
