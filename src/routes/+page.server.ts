import { and, desc, eq } from 'drizzle-orm';
import { listApprovedLibraries } from '$lib/server/libraries';
import { db } from '$lib/server/db/client';
import { homepageSlideRequests, libraries } from '$lib/server/db/schema';

function safeCtaUrl(value: string) {
  if (value.startsWith('/') && !value.startsWith('//') && !value.includes('\\')) return value;
  try {
    const url = new URL(value);
    if (url.protocol === 'https:' || url.protocol === 'http:') return value;
  } catch { /* fall back to the libraries page */ }
  return '/libraries';
}

function safeImageUrl(value: string | null) {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' || url.protocol === 'http:' ? value : null;
  } catch { return null; }
}

export async function load() {
  try {
    const rows = await listApprovedLibraries({ limit: 3 });
    const slideRows = await db.select({
      id: homepageSlideRequests.id,
      title: homepageSlideRequests.title,
      body: homepageSlideRequests.body,
      imageUrl: homepageSlideRequests.imageUrl,
      ctaLabel: homepageSlideRequests.ctaLabel,
      ctaUrl: homepageSlideRequests.ctaUrl,
      libraryName: libraries.name,
    })
      .from(homepageSlideRequests)
      .innerJoin(libraries, eq(libraries.id, homepageSlideRequests.libraryId))
      .where(and(eq(homepageSlideRequests.status, 'approved'), eq(homepageSlideRequests.isPublished, true), eq(libraries.status, 'approved')))
      .orderBy(desc(homepageSlideRequests.reviewedAt), desc(homepageSlideRequests.requestedAt))
      .limit(5)
      .catch((error) => {
        console.error('Published homepage slides are unavailable:', error);
        return [];
      });
    const slides = slideRows.map((slide) => ({
      ...slide,
      ctaUrl: safeCtaUrl(slide.ctaUrl),
      imageUrl: safeImageUrl(slide.imageUrl),
    }));
    return { libraries: rows, slides, serviceAvailable: true };
  } catch (cause) {
    console.error('Home library query failed:', cause instanceof Error ? cause.message : 'Unknown error');
    return { libraries: [], slides: [], serviceAvailable: false };
  }
}
