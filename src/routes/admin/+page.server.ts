import { and, asc, desc, eq, gt, ne } from 'drizzle-orm';
import { fail, redirect } from '@sveltejs/kit';
import { z } from 'zod';
import { db } from '$lib/server/db/client';
import {
  feePayments, homepageSlideRequests, libraryDocuments, libraryFloorColumns, libraryFloors, libraries, studentDocuments, students, users,
} from '$lib/server/db/schema';
import { roleHomePath } from '$lib/server/auth/roles';
import { deleteFile, putFile } from '$lib/server/storage';
import { generateTransactionId, validateUpload } from '$lib/server/uploads';
import { addMonths, dateInIndia, feeMonthInIndia } from '$lib/format';
import { monthlyLibraryFee } from '$lib/server/student-data';
import type { Actions, PageServerLoad } from './$types';

const libraryFor = (adminId: string) => db.query.libraries.findFirst({ where: eq(libraries.adminId, adminId) });
const shiftsOverlap = (left: string, right: string) => !((left === 'first_half' && right === 'second_half') || (left === 'second_half' && right === 'first_half'));
const isSeatConflict = (cause: unknown) => {
  const code = cause && typeof cause === 'object' && 'code' in cause ? String((cause as { code?: unknown }).code) : '';
  return code === '23P01' || code === '23505';
};
class FloorLayoutError extends Error {}
class SeatTakenError extends Error {}

export const load: PageServerLoad = async ({ locals }) => {
  if (!locals.user) redirect(303, '/app/login');
  if (locals.user.mustChangePassword) redirect(303, '/change-password');
  if (locals.user.role !== 'library_admin') redirect(303, roleHomePath(locals.user.role));
  try {
    const library = await libraryFor(locals.user.sub);
    if (!library) return { user: locals.user, library: null, floors: [], floorColumns: [], floorColumnsAvailable: false, members: [], documents: [], studentDocs: [], slideRequests: [], slideRequestsAvailable: false, monthlyRevenue: 0, todayRevenue: 0, pendingRevenue: 0, pendingStudents: 0, feeBreakdown: [], serviceAvailable: true };
    const month = feeMonthInIndia();
    const today = dateInIndia();
    const [floors, floorColumnsResult, members, slideRequestResult, documents, studentDocs, monthlyPayments] = await Promise.all([
      db.select().from(libraryFloors).where(eq(libraryFloors.libraryId, library.id)).orderBy(asc(libraryFloors.floorNumber)),
      db.select().from(libraryFloorColumns).where(eq(libraryFloorColumns.libraryId, library.id)).orderBy(asc(libraryFloorColumns.columnNumber))
        .then((rows) => ({ rows, available: true as const }))
        .catch((error) => { console.error('Floor columns are unavailable:', error); return { rows: [], available: false as const }; }),
      db.select({ id: students.id, name: users.name, mobile: users.mobile, status: students.status, floorNumber: students.floorNumber, seatNumber: students.seatNumber, seatShift: students.seatShift, fee: students.fee, aadhaarLast4: students.aadhaarLast4, parentMobile: students.parentMobile, emergencyMobile: students.emergencyMobile, membershipCode: students.membershipCode, membershipValidTill: students.membershipValidTill })
        .from(students).innerJoin(users, eq(users.id, students.userId)).where(eq(students.libraryId, library.id)).orderBy(asc(users.name)),
      db.select().from(homepageSlideRequests).where(eq(homepageSlideRequests.libraryId, library.id)).orderBy(desc(homepageSlideRequests.requestedAt)).limit(10)
        .then((rows) => ({ rows, available: true as const }))
        .catch((error) => { console.error('Homepage slide requests are unavailable:', error); return { rows: [], available: false as const }; }),
      db.select({
        id: libraryDocuments.id, title: libraryDocuments.title, category: libraryDocuments.category,
        originalName: libraryDocuments.originalName, mimeType: libraryDocuments.mimeType,
        sizeBytes: libraryDocuments.sizeBytes, createdAt: libraryDocuments.createdAt,
      }).from(libraryDocuments).where(eq(libraryDocuments.libraryId, library.id)).orderBy(desc(libraryDocuments.createdAt)),
      db.select({
        id: studentDocuments.id, studentId: studentDocuments.studentId, kind: studentDocuments.kind,
        originalName: studentDocuments.originalName, mimeType: studentDocuments.mimeType,
        sizeBytes: studentDocuments.sizeBytes, createdAt: studentDocuments.createdAt,
      }).from(studentDocuments).innerJoin(students, eq(students.id, studentDocuments.studentId))
        .where(eq(students.libraryId, library.id)).orderBy(desc(studentDocuments.createdAt)),
      db.select({ studentId: feePayments.studentId, amount: feePayments.amount, paidOn: feePayments.paidOn })
        .from(feePayments).where(and(eq(feePayments.libraryId, library.id), eq(feePayments.feeMonth, month))),
    ]);
    const monthlyRevenue = monthlyPayments.reduce((sum, payment) => sum + Number(payment.amount || 0), 0);
    const todayRevenue = monthlyPayments.filter((payment) => payment.paidOn === today).reduce((sum, payment) => sum + Number(payment.amount || 0), 0);
    const paidByStudent = new Map<string, number>();
    for (const payment of monthlyPayments) paidByStudent.set(payment.studentId, (paidByStudent.get(payment.studentId) ?? 0) + Number(payment.amount || 0));
    const feeBreakdown = members.filter((member) => member.status === 'approved').map((member) => {
      const monthlyFee = Number(member.fee || 0);
      const paid = paidByStudent.get(member.id) ?? 0;
      return { id: member.id, name: member.name, mobile: member.mobile, floorNumber: member.floorNumber, seatNumber: member.seatNumber, monthlyFee, paid, due: Math.max(0, monthlyFee - paid) };
    });
    const pendingStudents = feeBreakdown.filter((student) => student.due > 0).length;
    const pendingRevenue = feeBreakdown.reduce((sum, student) => sum + student.due, 0);
    return { user: locals.user, library, floors, floorColumns: floorColumnsResult.rows, floorColumnsAvailable: floorColumnsResult.available, members, documents, studentDocs, slideRequests: slideRequestResult.rows, slideRequestsAvailable: slideRequestResult.available, monthlyRevenue, todayRevenue, pendingRevenue, pendingStudents, feeBreakdown, serviceAvailable: true };
  } catch (error) {
    console.error('Library workspace load failed:', error);
    return { user: locals.user, library: null, floors: [], floorColumns: [], floorColumnsAvailable: false, members: [], documents: [], studentDocs: [], slideRequests: [], slideRequestsAvailable: false, monthlyRevenue: 0, todayRevenue: 0, pendingRevenue: 0, pendingStudents: 0, feeBreakdown: [], serviceAvailable: false };
  }
};

export const actions: Actions = {
  requestHomepageSlide: async ({ request, locals }) => {
    if (!locals.user || locals.user.role !== 'library_admin') return fail(403, { slideRequestError: 'Library access is required.' });
    let library;
    try {
      library = await libraryFor(locals.user.sub);
    } catch (error) {
      console.error('Library lookup for slide request failed:', error);
      return fail(503, { slideRequestError: 'Slide requests are temporarily unavailable. Please try again.' });
    }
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
      } catch { return fail(400, { slideRequestError: 'Image URL must be a valid HTTPS link.' }); }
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
    return { slideRequestSuccess: 'Slide request sent for review.' };
  },

  createFloor: async ({ request, locals }) => {
    if (!locals.user || locals.user.role !== 'library_admin') return fail(403, { error: 'Library access is required.' });
    const library = await libraryFor(locals.user.sub).catch(() => null);
    if (!library) return fail(404, { error: 'Library account not found.' });
    const form = await request.formData();
    const name = String(form.get('floorName') ?? '').trim();
    if (name.length < 2 || name.length > 48) return fail(400, { error: 'Enter a floor name between 2 and 48 characters.' });
    try {
      await db.transaction(async (tx) => {
        const existing = await tx.select().from(libraryFloors).where(eq(libraryFloors.libraryId, library.id)).orderBy(asc(libraryFloors.floorNumber));
        if (existing.length >= 20) throw new FloorLayoutError('A library can have up to 20 floors.');
        const floorNumber = existing.length + 1;
        await tx.insert(libraryFloors).values({ id: `${library.id}:floor:${floorNumber}`, libraryId: library.id, floorNumber, floorName: name, seatCount: 0 });
        await tx.update(libraries).set({ floorCount: floorNumber }).where(eq(libraries.id, library.id));
      });
      return { success: 'Floor created. Add columns and seats to finish the layout.' };
    } catch (cause) {
      if (cause instanceof FloorLayoutError) return fail(400, { error: cause.message });
      console.error('Floor creation failed:', cause);
      return fail(503, { error: 'The floor could not be created right now.' });
    }
  },

  addFloorColumn: async ({ request, locals }) => {
    if (!locals.user || locals.user.role !== 'library_admin') return fail(403, { error: 'Library access is required.' });
    const library = await libraryFor(locals.user.sub).catch(() => null);
    if (!library) return fail(404, { error: 'Library account not found.' });
    const form = await request.formData();
    const floorNumber = Number(form.get('floorNumber'));
    const seatCount = Number(form.get('seatCount'));
    if (!Number.isInteger(floorNumber) || floorNumber < 1 || !Number.isInteger(seatCount) || seatCount < 1 || seatCount > 100) return fail(400, { error: 'Choose a floor and enter 1–100 seats for this column.' });
    try {
      await db.transaction(async (tx) => {
        const floor = await tx.query.libraryFloors.findFirst({ where: and(eq(libraryFloors.libraryId, library.id), eq(libraryFloors.floorNumber, floorNumber)) });
        if (!floor) throw new FloorLayoutError('Choose a floor that belongs to this library.');
        const columns = await tx.select().from(libraryFloorColumns).where(eq(libraryFloorColumns.floorId, floor.id)).orderBy(asc(libraryFloorColumns.columnNumber));
        if (columns.length >= 20) throw new FloorLayoutError('A floor can have up to 20 columns.');
        if (floor.seatCount + seatCount > 500) throw new FloorLayoutError('A floor can have up to 500 numbered seats.');
        const columnNumber = Math.max(0, ...columns.map((column) => column.columnNumber)) + 1;
        await tx.insert(libraryFloorColumns).values({ id: `${floor.id}:column:${columnNumber}`, floorId: floor.id, libraryId: library.id, columnNumber, columnName: `C${columnNumber}`, seatCount });
        const nextCount = floor.seatCount + seatCount;
        await tx.update(libraryFloors).set({ seatCount: nextCount }).where(eq(libraryFloors.id, floor.id));
        const allFloors = await tx.select().from(libraryFloors).where(eq(libraryFloors.libraryId, library.id));
        const commonColumns = await tx.select().from(libraryFloorColumns).where(and(eq(libraryFloorColumns.libraryId, library.id), eq(libraryFloorColumns.columnNumber, 0)));
        await tx.update(libraries).set({ seatCount: allFloors.reduce((sum, row) => sum + row.seatCount, 0) + commonColumns.reduce((sum, row) => sum + row.seatCount, 0) }).where(eq(libraries.id, library.id));
      });
      return { success: 'Column added to the floor.' };
    } catch (cause) {
      if (cause instanceof FloorLayoutError) return fail(400, { error: cause.message });
      console.error('Floor column creation failed:', cause);
      return fail(503, { error: 'The column could not be added right now.' });
    }
  },

  updateFloorColumn: async ({ request, locals }) => {
    if (!locals.user || locals.user.role !== 'library_admin') return fail(403, { error: 'Library access is required.' });
    const library = await libraryFor(locals.user.sub).catch(() => null);
    if (!library) return fail(404, { error: 'Library account not found.' });
    const form = await request.formData();
    const columnId = String(form.get('columnId') ?? '');
    const seatCount = Number(form.get('seatCount'));
    if (!columnId || !Number.isInteger(seatCount) || seatCount < 0 || seatCount > 100) return fail(400, { error: 'Enter a column seat count from 0 to 100.' });
    try {
      await db.transaction(async (tx) => {
        const column = await tx.query.libraryFloorColumns.findFirst({ where: and(eq(libraryFloorColumns.id, columnId), eq(libraryFloorColumns.libraryId, library.id)) });
        if (!column) throw new FloorLayoutError('Choose a column in this library.');
        const floor = await tx.query.libraryFloors.findFirst({ where: eq(libraryFloors.id, column.floorId) });
        if (!floor) throw new FloorLayoutError('The selected floor no longer exists.');
        const columns = await tx.select().from(libraryFloorColumns).where(eq(libraryFloorColumns.floorId, floor.id)).orderBy(asc(libraryFloorColumns.columnNumber));
        const previousSeats = columns.filter((item) => item.columnNumber < column.columnNumber).reduce((sum, item) => sum + item.seatCount, 0);
        const delta = seatCount - column.seatCount;
        const assignments = await tx.select({ seatNumber: students.seatNumber }).from(students).where(and(eq(students.libraryId, library.id), eq(students.floorNumber, floor.floorNumber), gt(students.seatNumber, 0)));
        if (assignments.some((student) => student.seatNumber !== null && student.seatNumber > previousSeats)) throw new FloorLayoutError('Move assigned students from this and later columns before changing this column’s seat count.');
        if (floor.seatCount + delta > 500) throw new FloorLayoutError('A floor can have up to 500 numbered seats.');
        await tx.update(libraryFloorColumns).set({ seatCount }).where(eq(libraryFloorColumns.id, column.id));
        await tx.update(libraryFloors).set({ seatCount: floor.seatCount + delta }).where(eq(libraryFloors.id, floor.id));
        const allFloors = await tx.select().from(libraryFloors).where(eq(libraryFloors.libraryId, library.id));
        const commonColumns = await tx.select().from(libraryFloorColumns).where(and(eq(libraryFloorColumns.libraryId, library.id), eq(libraryFloorColumns.columnNumber, 0)));
        await tx.update(libraries).set({ seatCount: allFloors.reduce((sum, row) => sum + row.seatCount, 0) + commonColumns.reduce((sum, row) => sum + row.seatCount, 0) }).where(eq(libraries.id, library.id));
      });
      return { success: 'Column seat count updated.' };
    } catch (cause) {
      if (cause instanceof FloorLayoutError) return fail(409, { error: cause.message });
      console.error('Floor column update failed:', cause);
      return fail(503, { error: 'The column could not be updated right now.' });
    }
  },

  saveCommonSeats: async ({ request, locals }) => {
    if (!locals.user || locals.user.role !== 'library_admin') return fail(403, { error: 'Library access is required.' });
    const library = await libraryFor(locals.user.sub).catch(() => null);
    if (!library) return fail(404, { error: 'Library account not found.' });
    const form = await request.formData();
    const floorNumber = Number(form.get('floorNumber'));
    const commonSeatCount = Number(form.get('commonSeatCount'));
    if (!Number.isInteger(floorNumber) || floorNumber < 1 || !Number.isInteger(commonSeatCount) || commonSeatCount < 0 || commonSeatCount > 500) return fail(400, { error: 'Enter between 0 and 500 common seats.' });
    try {
      await db.transaction(async (tx) => {
        const floor = await tx.query.libraryFloors.findFirst({ where: and(eq(libraryFloors.libraryId, library.id), eq(libraryFloors.floorNumber, floorNumber)) });
        if (!floor) throw new FloorLayoutError('Choose a floor that belongs to this library.');
        await tx.insert(libraryFloorColumns).values({ id: `${floor.id}:column:common`, floorId: floor.id, libraryId: library.id, columnNumber: 0, columnName: 'Common', seatCount: commonSeatCount })
          .onConflictDoUpdate({ target: [libraryFloorColumns.floorId, libraryFloorColumns.columnNumber], set: { seatCount: commonSeatCount, columnName: 'Common' } });
        const allFloors = await tx.select().from(libraryFloors).where(eq(libraryFloors.libraryId, library.id));
        const commonColumns = await tx.select().from(libraryFloorColumns).where(and(eq(libraryFloorColumns.libraryId, library.id), eq(libraryFloorColumns.columnNumber, 0)));
        await tx.update(libraries).set({ seatCount: allFloors.reduce((sum, row) => sum + row.seatCount, 0) + commonColumns.reduce((sum, row) => sum + row.seatCount, 0) }).where(eq(libraries.id, library.id));
      });
      return { success: 'Common seat count updated.' };
    } catch (cause) {
      if (cause instanceof FloorLayoutError) return fail(400, { error: cause.message });
      console.error('Common seat update failed:', cause);
      return fail(503, { error: 'Common seats could not be updated right now.' });
    }
  },

  deleteFloor: async ({ request, locals }) => {
    if (!locals.user || locals.user.role !== 'library_admin') return fail(403, { error: 'Library access is required.' });
    const library = await libraryFor(locals.user.sub).catch(() => null);
    if (!library) return fail(404, { error: 'Library account not found.' });
    const form = await request.formData();
    const floorNumber = Number(form.get('floorNumber'));
    try {
      await db.transaction(async (tx) => {
        const floors = await tx.select().from(libraryFloors).where(eq(libraryFloors.libraryId, library.id)).orderBy(asc(libraryFloors.floorNumber));
        const floor = floors.find((item) => item.floorNumber === floorNumber);
        if (!floor || floorNumber !== floors.length) throw new FloorLayoutError('Remove the highest floor first so student floor numbers stay stable.');
        const assigned = await tx.select({ id: students.id }).from(students).where(and(eq(students.libraryId, library.id), eq(students.floorNumber, floorNumber), gt(students.seatNumber, 0)));
        if (assigned.length) throw new FloorLayoutError('Move all students off this floor before deleting it.');
        await tx.delete(libraryFloorColumns).where(eq(libraryFloorColumns.floorId, floor.id));
        await tx.delete(libraryFloors).where(eq(libraryFloors.id, floor.id));
        const remaining = floors.slice(0, -1);
        const commonColumns = await tx.select().from(libraryFloorColumns).where(and(eq(libraryFloorColumns.libraryId, library.id), eq(libraryFloorColumns.columnNumber, 0)));
        await tx.update(libraries).set({ floorCount: remaining.length, seatCount: remaining.reduce((sum, row) => sum + row.seatCount, 0) + commonColumns.filter((column) => column.floorId !== floor.id).reduce((sum, row) => sum + row.seatCount, 0) }).where(eq(libraries.id, library.id));
      });
      return { success: 'Floor removed.' };
    } catch (cause) {
      if (cause instanceof FloorLayoutError) return fail(409, { error: cause.message });
      console.error('Floor removal failed:', cause);
      return fail(503, { error: 'The floor could not be removed right now.' });
    }
  },

  assignSeat: async ({ request, locals }) => {
    if (!locals.user || locals.user.role !== 'library_admin') return fail(403, { error: 'Library access is required.' });
    let library;
    try {
      library = await libraryFor(locals.user.sub);
    } catch (error) {
      console.error('Library lookup for seat assignment failed:', error);
      return fail(503, { error: 'The seat could not be assigned right now. Please try again.' });
    }
    if (!library) return fail(404, { error: 'Library account not found.' });
    const form = await request.formData();
    const parsed = z.object({ studentId: z.string().uuid(), floorNumber: z.coerce.number().int().min(1), seatNumber: z.coerce.number().int().min(1) }).safeParse(Object.fromEntries(form));
    if (!parsed.success) return fail(400, { error: 'Choose a valid floor and seat number.' });
    const { studentId, floorNumber, seatNumber } = parsed.data;
    let floor;
    let student;
    try {
      [floor, student] = await Promise.all([
        db.query.libraryFloors.findFirst({ where: and(eq(libraryFloors.libraryId, library.id), eq(libraryFloors.floorNumber, floorNumber)) }),
        db.query.students.findFirst({ where: and(eq(students.id, studentId), eq(students.libraryId, library.id)) }),
      ]);
    } catch (error) {
      console.error('Seat assignment lookup failed:', error);
      return fail(503, { error: 'The seat could not be assigned right now. Please try again.' });
    }
    if (!floor || !student || seatNumber > floor.seatCount) return fail(400, { error: 'That floor or seat is not available in this library.' });
    try {
      await db.transaction(async (tx) => {
        const occupiedSeats = await tx.select({ seatShift: students.seatShift }).from(students)
          .where(and(eq(students.libraryId, library.id), eq(students.floorNumber, floorNumber), eq(students.seatNumber, seatNumber), eq(students.status, 'approved'), ne(students.id, studentId)));
        if (occupiedSeats.some((other) => shiftsOverlap(student.seatShift, other.seatShift))) throw new SeatTakenError();
        await tx.update(students).set({ floorNumber, seatNumber, status: 'approved' }).where(and(eq(students.id, studentId), eq(students.libraryId, library.id)));
        await tx.update(users).set({ active: true }).where(eq(users.id, student.userId));
      });
      return { success: `Seat ${seatNumber} on floor ${floorNumber} assigned.` };
    } catch (cause) {
      if (cause instanceof SeatTakenError || isSeatConflict(cause)) {
        return fail(409, { error: `Floor ${floorNumber}, seat ${seatNumber} is already assigned to a student.` });
      }
      console.error('Seat assignment failed:', cause);
      return fail(503, { error: 'The seat could not be assigned right now. Please try again.' });
    }
  },

  unassignSeat: async ({ request, locals }) => {
    if (!locals.user || locals.user.role !== 'library_admin') return fail(403, { error: 'Library access is required.' });
    const library = await libraryFor(locals.user.sub).catch(() => null);
    if (!library) return fail(404, { error: 'Library account not found.' });
    const form = await request.formData();
    const parsed = z.object({ studentId: z.string().uuid() }).safeParse({ studentId: form.get('studentId') });
    if (!parsed.success) return fail(400, { error: 'Choose a valid student.' });
    try {
      const [student] = await db.select({ id: students.id }).from(students)
        .where(and(eq(students.id, parsed.data.studentId), eq(students.libraryId, library.id))).limit(1);
      if (!student) return fail(404, { error: 'Student was not found in this library.' });
      await db.update(students).set({ seatNumber: null }).where(and(eq(students.id, student.id), eq(students.libraryId, library.id)));
      return { success: 'Seat assignment removed. Student account and attendance were kept.' };
    } catch (cause) {
      console.error('Seat unassignment failed:', cause);
      return fail(503, { error: 'Seat assignment could not be removed right now.' });
    }
  },

  uploadDocument: async ({ request, locals }) => {
    if (!locals.user || locals.user.role !== 'library_admin') return fail(403, { error: 'Library access is required.' });
    let library;
    try {
      library = await libraryFor(locals.user.sub);
    } catch (error) {
      console.error('Library lookup for document upload failed:', error);
      return fail(503, { error: 'Document upload is temporarily unavailable. Please try again.' });
    }
    if (!library) return fail(404, { error: 'Library account not found.' });
    const form = await request.formData();
    const title = String(form.get('title') ?? '').trim();
    const category = String(form.get('category') ?? '');
    if (title.length < 2 || title.length > 120) return fail(400, { error: 'Enter a document title between 2 and 120 characters.' });
    if (!['notes', 'books', 'others'].includes(category)) return fail(400, { error: 'Choose a document category.' });
    const validated = await validateUpload(form.get('file'), {
      allowed: ['application/pdf', 'image/jpeg', 'image/png'],
      maxBytes: 12 * 1024 * 1024,
      error: 'Choose a PDF, JPG or PNG document up to 12 MB.',
    });
    if (!validated.ok) return fail(400, { error: validated.error });
    const id = crypto.randomUUID();
    let stored;
    try {
      stored = await putFile(`libraries/${library.id}/documents/${id}.${validated.ext}`, validated.bytes, validated.mime);
      await db.insert(libraryDocuments).values({
        id, libraryId: library.id, title, category, originalName: validated.originalName,
        mimeType: validated.mime, sizeBytes: validated.size, storage: stored.storage,
        objectKey: stored.key, uploadedBy: locals.user.sub,
      });
    } catch (cause) {
      if (stored) await deleteFile(stored.key, stored.storage).catch(() => undefined);
      console.error('Library document upload failed:', cause);
      return fail(503, { error: 'Document could not be uploaded right now. Please try again.' });
    }
    return { success: `“${title}” uploaded and shared with students.` };
  },

  deleteDocument: async ({ request, locals }) => {
    if (!locals.user || locals.user.role !== 'library_admin') return fail(403, { error: 'Library access is required.' });
    let library;
    try {
      library = await libraryFor(locals.user.sub);
    } catch (error) {
      console.error('Library lookup for document removal failed:', error);
      return fail(503, { error: 'Document removal is temporarily unavailable. Please try again.' });
    }
    if (!library) return fail(404, { error: 'Library account not found.' });
    const form = await request.formData();
    const documentId = String(form.get('documentId') ?? '');
    if (!documentId) return fail(400, { error: 'Document was not found.' });
    try {
      const document = await db.query.libraryDocuments.findFirst({
        where: and(eq(libraryDocuments.id, documentId), eq(libraryDocuments.libraryId, library.id)),
      });
      if (!document) return fail(404, { error: 'Document was not found.' });
      await db.delete(libraryDocuments).where(eq(libraryDocuments.id, document.id));
      await deleteFile(document.objectKey, document.storage as 'r2' | 'local').catch(() => undefined);
      return { success: `“${document.title}” removed from student documents.` };
    } catch (cause) {
      console.error('Library document removal failed:', cause);
      return fail(503, { error: 'Document could not be removed right now. Please try again.' });
    }
  },

  recordFee: async ({ request, locals }) => {
    if (!locals.user || locals.user.role !== 'library_admin') return fail(403, { error: 'Library access is required.' });
    let library;
    try {
      library = await libraryFor(locals.user.sub);
    } catch (error) {
      console.error('Library lookup for fee recording failed:', error);
      return fail(503, { error: 'Fee recording is temporarily unavailable. Please try again.' });
    }
    if (!library) return fail(404, { error: 'Library account not found.' });
    const form = await request.formData();
    const studentId = String(form.get('studentId') ?? '');
    if (!studentId) return fail(400, { error: 'Student was not found.' });
    let student;
    try {
      [student] = await db.select({
        id: students.id, userId: students.userId, fee: students.fee, name: users.name,
      }).from(students).innerJoin(users, eq(users.id, students.userId))
        .where(and(eq(students.id, studentId), eq(students.libraryId, library.id))).limit(1);
    } catch (cause) {
      console.error('Fee recording student lookup failed:', cause);
      return fail(503, { error: 'Fee recording is temporarily unavailable. Please try again.' });
    }
    if (!student) return fail(404, { error: 'Student was not found in this library.' });
    const rawAmount = Number(form.get('amount') || student.fee || monthlyLibraryFee());
    if (!Number.isFinite(rawAmount) || rawAmount <= 0 || rawAmount > 100000) return fail(400, { error: 'Enter a valid fee amount.' });
    const amount = rawAmount.toFixed(2);
    const paidOn = dateInIndia();
    const validTill = addMonths(paidOn, 1);
    const feeMonth = feeMonthInIndia();
    const transactionId = generateTransactionId();
    try {
      await db.transaction(async (tx) => {
        const existing = await tx.query.feePayments.findFirst({
          where: and(eq(feePayments.studentId, student.id), eq(feePayments.feeMonth, feeMonth)),
        });
        if (existing) {
          await tx.update(feePayments).set({
            amount, paidOn, validTill, note: 'Fee recorded by library', transactionId,
            gatewayPaymentId: null, paymentMethod: 'manual', recordedBy: locals.user!.sub,
          }).where(eq(feePayments.id, existing.id));
        } else {
          await tx.insert(feePayments).values({
            id: crypto.randomUUID(), studentId: student.id, libraryId: library.id, amount, feeMonth,
            paidOn, note: 'Fee recorded by library', recordedBy: locals.user!.sub,
            transactionId, validTill, paymentMethod: 'manual',
          });
        }
        await tx.update(students).set({ status: 'approved', fee: amount, membershipValidTill: validTill }).where(eq(students.id, student.id));
        await tx.update(users).set({ active: true }).where(eq(users.id, student.userId));
      });
    } catch (cause) {
      console.error('Fee recording failed:', cause);
      return fail(503, { error: 'Fee could not be recorded right now. Please try again.' });
    }
    return { success: `Fee recorded for ${student.name}. Membership is active and valid till ${validTill}.` };
  },
};
