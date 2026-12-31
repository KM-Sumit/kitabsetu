import { asc, eq, sql } from 'drizzle-orm';
import { db } from '$lib/server/db/client';
import { libraries } from '$lib/server/db/schema';

// Drizzle renders `${libraries.id}` inside a raw sql subquery without a table
// qualifier (`"id"`), which is ambiguous with students.id/users.id. Qualify the
// outer table reference explicitly so PostgreSQL resolves it unambiguously.
const activeMemberCount = sql<number>`(select count(*)::int from library_app.students s join library_app.users u on u.id = s.user_id where s.library_id = "libraries"."id" and s.status = 'approved' and u.active = true)`;

export async function listApprovedLibraries(options: { limit?: number } = {}) {
  const query = db.select({
    id: libraries.id,
    name: libraries.name,
    place: libraries.place,
    seatCount: libraries.seatCount,
    activeMembers: activeMemberCount,
  }).from(libraries).where(eq(libraries.status, 'approved')).orderBy(asc(libraries.name));

  if (options.limit && options.limit > 0) return query.limit(options.limit);
  return query;
}
