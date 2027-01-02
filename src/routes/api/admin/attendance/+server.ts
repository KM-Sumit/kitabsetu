import { and, asc, eq, gte, lt } from 'drizzle-orm';
import { json } from '@sveltejs/kit';
import { db } from '$lib/server/db/client';
import { attendance, libraries, students, users } from '$lib/server/db/schema';
import { dateInIndia } from '$lib/format';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ locals, url }) => {
  if (!locals.user || locals.user.role !== 'library_admin') return json({ message: 'Library admin access is required.' }, { status: 403 });
  try {
    const [library] = await db.select({ id: libraries.id }).from(libraries).where(eq(libraries.adminId, locals.user.sub)).limit(1);
    if (!library) return json({ message: 'Library account not found.' }, { status: 404 });
    const requestedDate = url.searchParams.get('date') || dateInIndia();
    const parsed = new Date(`${requestedDate}T12:00:00Z`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(requestedDate) || Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== requestedDate) {
      return json({ message: 'Choose a valid attendance date.' }, { status: 400 });
    }
    const start = new Date(`${requestedDate}T00:00:00+05:30`);
    const end = new Date(start.getTime() + 24 * 60 * 60 * 1000);
    const rows = await db.select({
      id: attendance.id, name: users.name, mobile: users.mobile, seatNumber: students.seatNumber,
      floorNumber: students.floorNumber, checkInAt: attendance.checkInAt, checkOutAt: attendance.checkOutAt,
    }).from(attendance)
      .innerJoin(students, eq(students.id, attendance.studentId))
      .innerJoin(users, eq(users.id, students.userId))
      .where(and(eq(attendance.libraryId, library.id), gte(attendance.checkInAt, start), lt(attendance.checkInAt, end)))
      .orderBy(asc(attendance.checkInAt));
    return json({ date: requestedDate, records: rows }, { headers: { 'cache-control': 'private, no-store' } });
  } catch (error) {
    console.error('Admin attendance list failed:', error);
    return json({ message: 'Attendance list is temporarily unavailable.' }, { status: 503 });
  }
};
