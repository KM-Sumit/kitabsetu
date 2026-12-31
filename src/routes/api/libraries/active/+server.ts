import { db } from '$lib/server/db/client';
import { libraries } from '$lib/server/db/schema';
import { json } from '@sveltejs/kit';
import { asc, eq } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import { activeApprovedMemberCount } from '$lib/server/db/library-queries';

export async function GET() {
  try {
    const library = alias(libraries, 'l');
    const rows = await db.select({
      id: library.id,
      name: library.name,
      place: library.place,
      seatCount: library.seatCount,
      activeMembers: activeApprovedMemberCount,
    }).from(library).where(eq(library.status, 'approved')).orderBy(asc(library.name));
    return json(rows, { headers: { 'cache-control': 'public, max-age=60, stale-while-revalidate=120' } });
  } catch (error) {
    console.error('Active libraries query failed:', error);
    return json({ error: 'database_unavailable' }, { status: 503 });
  }
}
