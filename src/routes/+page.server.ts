import { db } from '$lib/server/db/client';
import { libraries } from '$lib/server/db/schema';
import { eq } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import { activeApprovedMemberCount } from '$lib/server/db/library-queries';

export async function load() {
  try {
    const library = alias(libraries, 'l');
    const rows = await db.select({
      id: library.id, name: library.name, place: library.place,
      seatCount: library.seatCount,
      activeMembers: activeApprovedMemberCount,
    }).from(library).where(eq(library.status, 'approved')).limit(3);
    return { libraries: rows, serviceAvailable: true };
  } catch { return { libraries: [], serviceAvailable: false }; }
}
