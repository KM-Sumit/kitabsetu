import { asc, eq } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import { db } from '$lib/server/db/client';
import { libraries } from '$lib/server/db/schema';
import { activeApprovedMemberCount } from '$lib/server/db/library-queries';

export async function listApprovedLibraries(options: { limit?: number } = {}) {
  // Alias the outer table and use the explicitly qualified correlated
  // subquery so PostgreSQL never resolves `id` against students/users.
  const library = alias(libraries, 'l');
  const query = db.select({
    id: library.id,
    name: library.name,
    place: library.place,
    seatCount: library.seatCount,
    activeMembers: activeApprovedMemberCount,
  }).from(library).where(eq(library.status, 'approved')).orderBy(asc(library.name));

  if (options.limit && options.limit > 0) return query.limit(options.limit);
  return query;
}
