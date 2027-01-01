import { env } from '$env/dynamic/private';
import { createClient, type RedisClientType } from 'redis';

type Entry = { value: unknown; expiresAt: number };
const memory = new Map<string, Entry>();
let redis: RedisClientType | undefined;
let connection: Promise<RedisClientType | undefined> | undefined;

async function getRedis() {
  if (!env.REDIS_URL) return undefined;
  if (redis?.isReady) return redis;
  connection ??= (async () => {
    try {
      redis = createClient({ url: env.REDIS_URL });
      redis.on('error', () => {});
      await redis.connect();
      return redis;
    } catch {
      redis = undefined;
      return undefined;
    } finally { connection = undefined; }
  })();
  return connection;
}

function pruneMemory(now = Date.now()) {
  for (const [key, entry] of memory) {
    if (entry.expiresAt <= now) memory.delete(key);
  }
  while (memory.size > 10_000) {
    const oldest = memory.keys().next().value;
    if (oldest === undefined) break;
    memory.delete(oldest);
  }
}

export async function cacheGet<T>(key: string): Promise<T | null> {
  const client = await getRedis();
  if (client) {
    try {
      const value = await client.get(key);
      return value === null ? null : JSON.parse(value) as T;
    } catch (error) {
      console.error('Cache read failed, falling back to memory:', error instanceof Error ? error.message : 'Unknown error');
    }
  }
  const entry = memory.get(key);
  if (!entry || entry.expiresAt <= Date.now()) { memory.delete(key); return null; }
  return entry.value as T;
}

export async function cacheSet(key: string, value: unknown, ttlSeconds: number) {
  if (!Number.isFinite(ttlSeconds) || ttlSeconds <= 0) return;
  const client = await getRedis();
  if (client) {
    try {
      await client.set(key, JSON.stringify(value), { EX: Math.ceil(ttlSeconds) });
      return;
    } catch (error) {
      console.error('Cache write failed, falling back to memory:', error instanceof Error ? error.message : 'Unknown error');
    }
  }
  memory.set(key, { value, expiresAt: Date.now() + ttlSeconds * 1000 });
  if (memory.size > 10_000) pruneMemory();
}
