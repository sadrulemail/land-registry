import 'reflect-metadata';
import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { DataSource } from 'typeorm';

// The TypeORM CLI runs outside Nest, so load the same .env files ConfigModule would (first one wins).
for (const candidate of ['.env', '../../.env']) {
  const file = resolve(process.cwd(), candidate);
  if (existsSync(file)) process.loadEnvFile(file);
}

/** Glob of compiled migrations, shared with the application's TypeORM setup. */
export const MIGRATIONS = [join(__dirname, 'migrations', '*.js')];

export default new DataSource({
  type: 'postgres',
  url: process.env.DATABASE_URL,
  entities: [join(__dirname, '..', 'modules', '**', '*.entity.js')],
  migrations: MIGRATIONS,
});
