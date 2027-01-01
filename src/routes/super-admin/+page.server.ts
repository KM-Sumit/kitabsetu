import { and, asc, desc, eq } from 'drizzle-orm';
import { fail, redirect } from '@sveltejs/kit';
import { z } from 'zod';
import { db } from '$lib/server/db/client';
import { homepageSlideRequests, libraries, users } from '$lib/server/db/schema';
import { roleHomePath } from '$lib/server/auth/roles';
import type { Actions, PageServerLoad } from './$types';

const slideIdSchema = z.string().trim().min(1).max(100);
const parseSlideId = (form: FormData) => {
  const parsed = slideIdSchema.safeParse(form.get('slideId'));
  return parsed.success ? parsed.data : null;
};

export const load: PageServerLoad = async ({ locals }) => {
  if (!locals.user) redirect(303, '/app/login');
  if (locals.user.mustChangePassword) redirect(303, '/change-password');
  if (locals.user.role !== 'super_admin') redirect(303, roleHomePath(locals.user.role));
  try {
    const [admins, slideRequestResult] = await Promise.all([
      db.select({ id: users.id, name: users.name, mobile: users.mobile, active: users.active, libraryName: libraries.name })
        .from(users).leftJoin(libraries, eq(libraries.adminId, users.id)).where(eq(users.role, 'library_admin')).orderBy(asc(users.name)),
      db.select({ id: homepageSlideRequests.id, libraryId: homepageSlideRequests.libraryId, libraryName: libraries.name, title: homepageSlideRequests.title, body: homepageSlideRequests.body, imageUrl: homepageSlideRequests.imageUrl, ctaLabel: homepageSlideRequests.ctaLabel, ctaUrl: homepageSlideRequests.ctaUrl, status: homepageSlideRequests.status, isPublished: homepageSlideRequests.isPublished, requestedAt: homepageSlideRequests.requestedAt, reviewNote: homepageSlideRequests.reviewNote })
        .from(homepageSlideRequests).innerJoin(libraries, eq(libraries.id, homepageSlideRequests.libraryId)).orderBy(desc(homepageSlideRequests.requestedAt))
        .then((rows) => ({ rows, available: true as const }))
        .catch((error) => { console.error('Homepage slide review list is unavailable:', error); return { rows: [], available: false as const }; }),
    ]);
    return { user: locals.user, admins, slideRequests: slideRequestResult.rows, slideRequestsAvailable: slideRequestResult.available, serviceAvailable: true };
  } catch (error) {
    console.error('Platform console load failed:', error);
    return { user: locals.user, admins: [], slideRequests: [], slideRequestsAvailable: false, serviceAvailable: false };
  }
};

export const actions: Actions = {
  approveSlide: async ({ request, locals }) => {
    if (!locals.user || locals.user.role !== 'super_admin') return fail(403, { slideReviewError: 'Platform access is required.' });
    const form = await request.formData();
    const id = parseSlideId(form);
    if (!id) return fail(400, { slideReviewError: 'Slide request ID is required.' });
    try {
      const [updated] = await db.update(homepageSlideRequests).set({ status: 'approved', reviewedAt: new Date(), reviewedBy: locals.user.sub, reviewNote: null })
        .where(and(eq(homepageSlideRequests.id, id), eq(homepageSlideRequests.status, 'pending'))).returning({ id: homepageSlideRequests.id });
      if (!updated) return fail(409, { slideReviewError: 'This request is no longer pending.' });
    } catch (error) {
      console.error('Slide approval failed:', error);
      return fail(503, { slideReviewError: 'Slide review is temporarily unavailable. Please try again.' });
    }
    return { slideReviewSuccess: 'Request approved. Publish it when it is ready for the homepage.' };
  },
  rejectSlide: async ({ request, locals }) => {
    if (!locals.user || locals.user.role !== 'super_admin') return fail(403, { slideReviewError: 'Platform access is required.' });
    const form = await request.formData();
    const id = parseSlideId(form);
    const reviewNote = String(form.get('reviewNote') || '').trim().slice(0, 240);
    if (!id) return fail(400, { slideReviewError: 'Slide request ID is required.' });
    try {
      const [updated] = await db.update(homepageSlideRequests).set({ status: 'rejected', isPublished: false, reviewedAt: new Date(), reviewedBy: locals.user.sub, reviewNote: reviewNote || 'Not approved during review.' })
        .where(and(eq(homepageSlideRequests.id, id), eq(homepageSlideRequests.status, 'pending'))).returning({ id: homepageSlideRequests.id });
      if (!updated) return fail(409, { slideReviewError: 'This request is no longer pending.' });
    } catch (error) {
      console.error('Slide rejection failed:', error);
      return fail(503, { slideReviewError: 'Slide review is temporarily unavailable. Please try again.' });
    }
    return { slideReviewSuccess: 'Slide request rejected.' };
  },
  publishSlide: async ({ request, locals }) => {
    if (!locals.user || locals.user.role !== 'super_admin') return fail(403, { slideReviewError: 'Platform access is required.' });
    const form = await request.formData();
    const id = parseSlideId(form);
    if (!id) return fail(400, { slideReviewError: 'Slide request ID is required.' });
    try {
      const [updated] = await db.update(homepageSlideRequests).set({ isPublished: true })
        .where(and(eq(homepageSlideRequests.id, id), eq(homepageSlideRequests.status, 'approved'))).returning({ id: homepageSlideRequests.id });
      if (!updated) return fail(409, { slideReviewError: 'Approve this request before publishing it.' });
    } catch (error) {
      console.error('Slide publishing failed:', error);
      return fail(503, { slideReviewError: 'Slide review is temporarily unavailable. Please try again.' });
    }
    return { slideReviewSuccess: 'Slide published on the homepage.' };
  },
  unpublishSlide: async ({ request, locals }) => {
    if (!locals.user || locals.user.role !== 'super_admin') return fail(403, { slideReviewError: 'Platform access is required.' });
    const form = await request.formData();
    const id = parseSlideId(form);
    if (!id) return fail(400, { slideReviewError: 'Slide request ID is required.' });
    try {
      const [updated] = await db.update(homepageSlideRequests).set({ isPublished: false })
        .where(and(eq(homepageSlideRequests.id, id), eq(homepageSlideRequests.status, 'approved'))).returning({ id: homepageSlideRequests.id });
      if (!updated) return fail(404, { slideReviewError: 'Slide is not published or could not be found.' });
    } catch (error) {
      console.error('Slide unpublishing failed:', error);
      return fail(503, { slideReviewError: 'Slide review is temporarily unavailable. Please try again.' });
    }
    return { slideReviewSuccess: 'Slide removed from the homepage.' };
  },
};
