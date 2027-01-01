import { sql } from 'drizzle-orm';
import { db } from '$lib/server/db/client';
import { json } from '@sveltejs/kit';

const headers = { 'cache-control': 'no-store' };

export async function GET() {
  try {
    await db.execute(sql`select 1`);
    return json({ status: 'ok', service: 'kitabsetu-web-api', database: 'postgresql' }, { headers });
  } catch {
    return json({ status: 'unavailable', service: 'kitabsetu-web-api' }, { status: 503, headers });
  }
}
