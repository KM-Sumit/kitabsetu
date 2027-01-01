import { sql } from 'drizzle-orm';
import { db } from '$lib/server/db/client';
import { renderMetrics } from '$lib/server/metrics';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async () => {
  let dbUp = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    await Promise.race([
      db.execute(sql`select 1`),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error('database metrics timeout')), 2500);
      }),
    ]);
    dbUp = 1;
  } catch {
    dbUp = 0;
  } finally {
    if (timer) clearTimeout(timer);
  }

  return new Response(renderMetrics({ dbUp }), {
    headers: {
      'content-type': 'text/plain; version=0.0.4; charset=utf-8',
      'cache-control': 'no-store',
    },
  });
};
