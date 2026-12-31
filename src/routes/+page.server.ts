import { db } from '$lib/server/db/client';
import { libraries } from '$lib/server/db/schema';
import { eq, sql } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';

export async function load() {
  try {
    const library = alias(libraries, 'l');
    const rows = await db.select({
      id: library.id, name: library.name, place: library.place,
      seatCount: library.seatCount,
      activeMembers: sql<number>`(select count(*)::int from library_app.students s join library_app.users u on u.id=s.user_id where s.library_id = "l"."id" and s.status='approved' and u.active=true)`,
    }).from(library).where(eq(library.status, 'approved')).limit(3);
    return { libraries: rows, serviceAvailable: true };
  } catch { return { libraries: [], serviceAvailable: false }; }
}
