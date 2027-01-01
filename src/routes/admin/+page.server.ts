import { and, asc, desc, eq, gt } from 'drizzle-orm';
import { fail, redirect } from '@sveltejs/kit';
import { z } from 'zod';
import { db } from '$lib/server/db/client';
import { homepageSlideRequests, libraryFloors, libraries, students, users } from '$lib/server/db/schema';
import type { Actions, PageServerLoad } from './$types';

const libraryFor = (adminId: string) => db.query.libraries.findFirst({ where: eq(libraries.adminId, adminId) });

export const load: PageServerLoad = async ({ locals }) => {
  if (!locals.user) redirect(303, '/login');
  if (locals.user.mustChangePassword) redirect(303, '/change-password');
  if (locals.user.role === 'student') redirect(303, '/student');
  const library = await libraryFor(locals.user.sub);
  if (!library) return { user: locals.user, library: null, floors: [], members: [], slideRequests: [], slideRequestsAvailable: false };
  const [floors, members, slideRequestResult] = await Promise.all([
    db.select().from(libraryFloors).where(eq(libraryFloors.libraryId, library.id)).orderBy(asc(libraryFloors.floorNumber)),
    db.select({ id: students.id, name: users.name, mobile: users.mobile, status: students.status, floorNumber: students.floorNumber, seatNumber: students.seatNumber, fee: students.fee, aadhaarLast4: students.aadhaarLast4, parentMobile: students.parentMobile, emergencyMobile: students.emergencyMobile })
      .from(students).innerJoin(users, eq(users.id, students.userId)).where(eq(students.libraryId, library.id)).orderBy(asc(users.name)),
    db.select().from(homepageSlideRequests).where(eq(homepageSlideRequests.libraryId, library.id)).orderBy(desc(homepageSlideRequests.requestedAt)).limit(10)
      .then((rows) => ({ rows, available: true as const }))
      .catch((error) => { console.error('Homepage slide requests are unavailable:', error); return { rows: [], available: false as const }; }),
  ]);
  return { user: locals.user, library, floors, members, slideRequests: slideRequestResult.rows, slideRequestsAvailable: slideRequestResult.available };
};

export const actions: Actions = {
  requestHomepageSlide: async ({ request, locals }) => {
    if (!locals.user || locals.user.role !== 'library_admin') return fail(403, { slideRequestError: 'Library administrator access is required.' });
    const library = await libraryFor(locals.user.sub);
    if (!library) return fail(404, { slideRequestError: 'Library account not found.' });
    const form = await request.formData();
    const input = z.object({
      title: z.string().trim().min(4).max(80),
      body: z.string().trim().min(12).max(320),
      imageUrl: z.string().trim().max(2048).optional().or(z.literal('')),
      ctaLabel: z.string().trim().min(2).max(32),
      ctaUrl: z.string().trim().min(1).max(2048),
    }).safeParse(Object.fromEntries(form));
    if (!input.success) return fail(400, { slideRequestError: 'Add a short title, description, button label and a valid link.' });
    const imageUrl = input.data.imageUrl || null;
    if (imageUrl) {
      try {
        const url = new URL(imageUrl);
        if (url.protocol !== 'https:') throw new Error('Unsupported image protocol.');
      } catch { return fail(400, { slideRequestError: 'Image URL must be a valid HTTPS or HTTP link.' }); }
    }
    const ctaUrl = input.data.ctaUrl;
    if (!ctaUrl.startsWith('/') || ctaUrl.startsWith('//') || ctaUrl.includes('\\')) {
      try {
        const url = new URL(ctaUrl);
        if (!['http:', 'https:'].includes(url.protocol)) throw new Error('Unsupported button link protocol.');
      } catch { return fail(400, { slideRequestError: 'Button link must be a site path or an HTTPS/HTTP URL.' }); }
    }
    try {
      await db.insert(homepageSlideRequests).values({
        id: crypto.randomUUID(), libraryId: library.id, requestedBy: locals.user.sub,
        title: input.data.title, body: input.data.body, imageUrl,
        ctaLabel: input.data.ctaLabel, ctaUrl, status: 'pending', isPublished: false,
      });
    } catch (error) {
      console.error('Homepage slide request failed:', error);
      return fail(503, { slideRequestError: 'Could not send the slide request. Please try again.' });
    }
    return { slideRequestSuccess: 'Slide request sent to the Super Admin for review.' };
  },

  saveFloors: async ({ request, locals }) => {
    if (!locals.user || locals.user.role !== 'library_admin') return fail(403, { error: 'Library administrator access is required.' });
    const library = await libraryFor(locals.user.sub);
    if (!library) return fail(404, { error: 'Library account not found.' });
    const form = await request.formData();
    const count = Number(form.get('floorCount'));
    const seatCounts = String(form.get('seatCounts') || '').split(',').map((value) => Number(value.trim()));
    if (!Number.isInteger(count) || count < 1 || count > 20 || seatCounts.length !== count || seatCounts.some((value) => !Number.isInteger(value) || value < 0 || value > 500)) {
      return fail(400, { error: 'Enter 1–20 floors and one valid seat capacity per floor, separated by commas.' });
    }
    try {
      await db.transaction(async (tx) => {
        const assigned = await tx.select({ floorNumber: students.floorNumber, seatNumber: students.seatNumber }).from(students).where(and(eq(students.libraryId, library.id), gt(students.seatNumber, 0)));
        if (assigned.some((student) => student.floorNumber > count)) throw new Error('Move students off floors being removed before saving this layout.');
        if (assigned.some((student) => student.seatNumber !== null && student.seatNumber > seatCounts[student.floorNumber - 1])) throw new Error('Increase that floor’s capacity or move its highest assigned seats before saving.');
        await tx.delete(libraryFloors).where(and(eq(libraryFloors.libraryId, library.id), gt(libraryFloors.floorNumber, count)));
        for (let index = 0; index < count; index += 1) {
          const floorNumber = index + 1;
          await tx.insert(libraryFloors).values({ id: `${library.id}:floor:${floorNumber}`, libraryId: library.id, floorNumber, floorName: floorNumber === 1 ? 'Ground floor' : `Floor ${floorNumber}`, seatCount: seatCounts[index] })
            .onConflictDoUpdate({ target: [libraryFloors.libraryId, libraryFloors.floorNumber], set: { seatCount: seatCounts[index], floorName: floorNumber === 1 ? 'Ground floor' : `Floor ${floorNumber}` } });
        }
        await tx.update(libraries).set({ floorCount: count, seatCount: seatCounts.reduce((sum, value) => sum + value, 0) }).where(eq(libraries.id, library.id));
      });
      return { success: 'Floor layout saved.' };
    } catch (cause) {
      return fail(409, { error: cause instanceof Error ? cause.message : 'Could not save the floor layout.' });
    }
  },

  assignSeat: async ({ request, locals }) => {
    if (!locals.user || locals.user.role !== 'library_admin') return fail(403, { error: 'Library administrator access is required.' });
    const library = await libraryFor(locals.user.sub);
    if (!library) return fail(404, { error: 'Library account not found.' });
    const form = await request.formData();
    const parsed = z.object({ studentId: z.string().uuid(), floorNumber: z.coerce.number().int().min(1), seatNumber: z.coerce.number().int().min(1) }).safeParse(Object.fromEntries(form));
    if (!parsed.success) return fail(400, { error: 'Choose a valid floor and seat number.' });
    const { studentId, floorNumber, seatNumber } = parsed.data;
    const floor = await db.query.libraryFloors.findFirst({ where: and(eq(libraryFloors.libraryId, library.id), eq(libraryFloors.floorNumber, floorNumber)) });
    const student = await db.query.students.findFirst({ where: and(eq(students.id, studentId), eq(students.libraryId, library.id)) });
    if (!floor || !student || seatNumber > floor.seatCount) return fail(400, { error: 'That floor or seat is not available in this library.' });
    try {
      await db.transaction(async (tx) => {
        await tx.update(students).set({ floorNumber, seatNumber, status: 'approved' }).where(and(eq(students.id, studentId), eq(students.libraryId, library.id)));
        await tx.update(users).set({ active: true }).where(eq(users.id, student.userId));
      });
      return { success: `Seat ${seatNumber} on floor ${floorNumber} assigned.` };
    } catch {
      return fail(409, { error: `Floor ${floorNumber}, seat ${seatNumber} is already assigned to a student.` });
    }
  },
};
