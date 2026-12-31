import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import { env } from '$env/dynamic/private';
import * as schema from './schema';

const url = env.DATABASE_URL?.trim();
if (!url) throw new Error('DATABASE_URL is required for PostgreSQL.');

let parsedUrl: URL;
try {
  parsedUrl = new URL(url);
} catch {
  throw new Error('DATABASE_URL must be a valid PostgreSQL connection URL.');
}
if (!['postgres:', 'postgresql:'].includes(parsedUrl.protocol)) {
  throw new Error(`DATABASE_URL must use the PostgreSQL protocol (postgres:// or postgresql://), received ${parsedUrl.protocol}`);
}

const requestedPoolMax = Number(env.PG_POOL_MAX ?? 8);
const poolMax = Number.isInteger(requestedPoolMax) && requestedPoolMax > 0 ? Math.min(requestedPoolMax, 50) : 8;

const client = postgres(url, {
  max: poolMax,
  idle_timeout: 20,
  connect_timeout: 10,
  connection: { application_name: 'kitabsetu-web' },
  // Most self-hosted Postgres (Dokploy/Docker) has no TLS; opt in with DATABASE_SSL=require.
  ssl: env.DATABASE_SSL === 'require' ? 'require' : false,
});

export const db = drizzle(client, { schema });
export { client as sqlClient };
