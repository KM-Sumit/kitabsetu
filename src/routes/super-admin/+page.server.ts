import { and, asc, desc, eq } from 'drizzle-orm';
import { fail, redirect } from '@sveltejs/kit';
import { db } from '$lib/server/db/client';
import { homepageSlideRequests, libraries, users } from '$lib/server/db/schema';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
  if (!locals.user) redirect(303, '/login');
  if (locals.user.role !== 'super_admin') redirect(303, locals.user.role === 'student' ? '/student' : '/admin');
  if (locals.user.mustChangePassword) redirect(303, '/change-password');
  const [admins, slideRequestResult] = await Promise.all([
    db.select({ id: users.id, name: users.name, mobile: users.mobile, active: users.active, libraryName: libraries.name })
      .from(users).leftJoin(libraries, eq(libraries.adminId, users.id)).where(eq(users.role, 'library_admin')).orderBy(asc(users.name)),
    db.select({ id: homepageSlideRequests.id, libraryId: homepageSlideRequests.libraryId, libraryName: libraries.name, title: homepageSlideRequests.title, body: homepageSlideRequests.body, imageUrl: homepageSlideRequests.imageUrl, ctaLabel: homepageSlideRequests.ctaLabel, ctaUrl: homepageSlideRequests.ctaUrl, status: homepageSlideRequests.status, isPublished: homepageSlideRequests.isPublished, requestedAt: homepageSlideRequests.requestedAt, reviewNote: homepageSlideRequests.reviewNote })
      .from(homepageSlideRequests).innerJoin(libraries, eq(libraries.id, homepageSlideRequests.libraryId)).orderBy(desc(homepageSlideRequests.requestedAt))
      .then((rows) => ({ rows, available: true as const }))
      .catch((error) => { console.error('Homepage slide review list is unavailable:', error); return { rows: [], available: false as const }; }),
  ]);
  return { user: locals.user, admins, slideRequests: slideRequestResult.rows, slideRequestsAvailable: slideRequestResult.available };
};

export const actions: Actions = {
  approveSlide: async ({ request, locals }) => {
    if (!locals.user || locals.user.role !== 'super_admin') return fail(403, { slideReviewError: 'Super Admin access is required.' });
    const form = await request.formData();
    const id = String(form.get('slideId') || '');
    if (!id) return fail(400, { slideReviewError: 'Slide request ID is required.' });
    const [updated] = await db.update(homepageSlideRequests).set({ status: 'approved', reviewedAt: new Date(), reviewedBy: locals.user.sub, reviewNote: null })
      .where(and(eq(homepageSlideRequests.id, id), eq(homepageSlideRequests.status, 'pending'))).returning({ id: homepageSlideRequests.id });
    if (!updated) return fail(409, { slideReviewError: 'This request is no longer pending.' });
    return { slideReviewSuccess: 'Request approved. Publish it when it is ready for the homepage.' };
  },
  rejectSlide: async ({ request, locals }) => {
    if (!locals.user || locals.user.role !== 'super_admin') return fail(403, { slideReviewError: 'Super Admin access is required.' });
    const form = await request.formData();
    const id = String(form.get('slideId') || '');
    const reviewNote = String(form.get('reviewNote') || '').trim().slice(0, 240);
    if (!id) return fail(400, { slideReviewError: 'Slide request ID is required.' });
    const [updated] = await db.update(homepageSlideRequests).set({ status: 'rejected', isPublished: false, reviewedAt: new Date(), reviewedBy: locals.user.sub, reviewNote: reviewNote || 'Not approved by the Super Admin.' })
      .where(and(eq(homepageSlideRequests.id, id), eq(homepageSlideRequests.status, 'pending'))).returning({ id: homepageSlideRequests.id });
    if (!updated) return fail(409, { slideReviewError: 'This request is no longer pending.' });
    return { slideReviewSuccess: 'Slide request rejected.' };
  },
  publishSlide: async ({ request, locals }) => {
    if (!locals.user || locals.user.role !== 'super_admin') return fail(403, { slideReviewError: 'Super Admin access is required.' });
    const form = await request.formData();
    const id = String(form.get('slideId') || '');
    if (!id) return fail(400, { slideReviewError: 'Slide request ID is required.' });
    const [updated] = await db.update(homepageSlideRequests).set({ isPublished: true })
      .where(and(eq(homepageSlideRequests.id, id), eq(homepageSlideRequests.status, 'approved'))).returning({ id: homepageSlideRequests.id });
    if (!updated) return fail(409, { slideReviewError: 'Approve this request before publishing it.' });
    return { slideReviewSuccess: 'Slide published on the homepage.' };
  },
  unpublishSlide: async ({ request, locals }) => {
    if (!locals.user || locals.user.role !== 'super_admin') return fail(403, { slideReviewError: 'Super Admin access is required.' });
    const form = await request.formData();
    const id = String(form.get('slideId') || '');
    if (!id) return fail(400, { slideReviewError: 'Slide request ID is required.' });
    const [updated] = await db.update(homepageSlideRequests).set({ isPublished: false })
      .where(and(eq(homepageSlideRequests.id, id), eq(homepageSlideRequests.status, 'approved'))).returning({ id: homepageSlideRequests.id });
    if (!updated) return fail(404, { slideReviewError: 'Published slide not found.' });
    return { slideReviewSuccess: 'Slide removed from the homepage.' };
  },
};
