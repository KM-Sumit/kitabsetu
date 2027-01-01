import { db } from '$lib/server/db/client';
import { libraries } from '$lib/server/db/schema';
import { and, desc, eq } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import { activeApprovedMemberCount } from '$lib/server/db/library-queries';
import { homepageSlideRequests } from '$lib/server/db/schema';

export async function load() {
  try {
    const library = alias(libraries, 'l');
    const rows = await db.select({
        id: library.id, name: library.name, place: library.place,
        seatCount: library.seatCount,
        activeMembers: activeApprovedMemberCount,
      }).from(library).where(eq(library.status, 'approved')).limit(3);
    const slides = await db.select({ id: homepageSlideRequests.id, title: homepageSlideRequests.title, body: homepageSlideRequests.body, imageUrl: homepageSlideRequests.imageUrl, ctaLabel: homepageSlideRequests.ctaLabel, ctaUrl: homepageSlideRequests.ctaUrl, libraryName: libraries.name })
        .from(homepageSlideRequests)
        .innerJoin(libraries, eq(libraries.id, homepageSlideRequests.libraryId))
        .where(and(eq(homepageSlideRequests.status, 'approved'), eq(homepageSlideRequests.isPublished, true), eq(libraries.status, 'approved')))
        .orderBy(desc(homepageSlideRequests.reviewedAt), desc(homepageSlideRequests.requestedAt))
        .limit(5)
        .catch((error) => { console.error('Published homepage slides are unavailable:', error); return []; });
    return { libraries: rows, slides, serviceAvailable: true };
  } catch { return { libraries: [], slides: [], serviceAvailable: false }; }
}
