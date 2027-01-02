import { and, desc, eq, isNull } from 'drizzle-orm';
import { json } from '@sveltejs/kit';
import { db } from '$lib/server/db/client';
import { attendance, students } from '$lib/server/db/schema';
import { getStudentContext } from '$lib/server/student-data';
import { isValidAttendanceQr } from '$lib/server/attendance-qr';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = async ({ locals, request }) => {
  if (!locals.user || locals.user.role !== 'student') return json({ message: 'Student sign-in is required.' }, { status: 403 });
  let body: unknown;
  try { body = await request.json(); } catch { return json({ message: 'Scan a valid attendance QR code.' }, { status: 400 }); }
  const qrValue = body && typeof body === 'object' && 'qrValue' in body && typeof body.qrValue === 'string' ? body.qrValue : '';
  const context = await getStudentContext(locals.user.sub).catch(() => null);
  if (!context) return json({ message: 'Student profile was not found.' }, { status: 404 });
  if (context.student.status !== 'approved' || !context.student.membershipCode) return json({ message: 'Your library membership must be approved before attendance can be recorded.' }, { status: 403 });
  try {
    if (!isValidAttendanceQr(qrValue, context.student.libraryId)) return json({ message: 'This QR code is not valid for your library.' }, { status: 400 });
    const result = await db.transaction(async (tx) => {
      // Lock the student row so two quick scans cannot create two open visits.
      const [lockedStudent] = await tx.select({ id: students.id }).from(students)
        .where(and(eq(students.id, context.student.id), eq(students.libraryId, context.student.libraryId))).for('update').limit(1);
      if (!lockedStudent) return null;
      const [open] = await tx.select({ id: attendance.id, checkInAt: attendance.checkInAt })
        .from(attendance).where(and(eq(attendance.studentId, context.student.id), eq(attendance.libraryId, context.student.libraryId), isNull(attendance.checkOutAt)))
        .orderBy(desc(attendance.checkInAt)).limit(1);
      const now = new Date();
      if (open) {
        const checkInAt = open.checkInAt instanceof Date ? open.checkInAt : new Date(open.checkInAt);
        const maxHours = context.student.seatShift === 'full_day' ? 22 : 12;
        const elapsedSeconds = Math.max(0, Math.floor((now.getTime() - checkInAt.getTime()) / 1000));
        if (elapsedSeconds >= maxHours * 3600) {
          await tx.update(attendance).set({ checkOutAt: new Date(checkInAt.getTime() + maxHours * 3_600_000) }).where(and(eq(attendance.id, open.id), isNull(attendance.checkOutAt)));
        } else {
          await tx.update(attendance).set({ checkOutAt: now }).where(and(eq(attendance.id, open.id), isNull(attendance.checkOutAt)));
          return { status: 'checked_out' as const, checkInAt: checkInAt.toISOString(), checkOutAt: now.toISOString(), durationSeconds: elapsedSeconds, durationMinutes: Math.floor(elapsedSeconds / 60) };
        }
      }
      const checkInAt = new Date();
      await tx.insert(attendance).values({ id: crypto.randomUUID(), studentId: context.student.id, libraryId: context.student.libraryId, checkInAt });
      return { status: 'checked_in' as const, checkInAt: checkInAt.toISOString(), durationSeconds: 0, durationMinutes: 0 };
    });
    if (!result) return json({ message: 'Student membership is no longer available.' }, { status: 403 });
    return json(result);
  } catch (error) {
    console.error('Student QR attendance scan failed:', error);
    return json({ message: 'Could not save attendance right now. Please try again.' }, { status: 503 });
  }
};
