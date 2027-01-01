import { randomInt } from 'node:crypto';
import { eq, and, sql } from 'drizzle-orm';
import { error, json } from '@sveltejs/kit';
import { db } from '$lib/server/db/client';
import { libraries, students, users } from '$lib/server/db/schema';
import { passwordHash } from '$lib/server/auth/password';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = async ({ locals, params }) => {
  if (!locals.user || locals.user.mustChangePassword || locals.user.role !== 'library_admin') error(403, 'Library access is required.');
  let library;
  let student;
  try {
    library = await db.query.libraries.findFirst({ where: eq(libraries.adminId, locals.user.sub), columns: { id: true } });
    if (library) student = await db.query.students.findFirst({ where: and(eq(students.id, params.id), eq(students.libraryId, library.id)), columns: { userId: true } });
  } catch (cause) {
    console.error('Student PIN reset lookup failed:', cause);
    error(503, 'Password reset is temporarily unavailable. Please try again.');
  }
  if (!library) error(404, 'Library account not found.');
  if (!student) error(404, 'Student was not found in this library.');
  const temporaryPin = String(randomInt(10_000_000, 100_000_000));
  try {
    const passwordHashValue = await passwordHash(temporaryPin);
    await db.update(users).set({ passwordHash: passwordHashValue, passwordResetRequired: true, sessionVersion: sql`${users.sessionVersion} + 1` }).where(eq(users.id, student.userId));
  } catch (cause) {
    console.error('Student PIN reset failed:', cause);
    error(503, 'Password reset is temporarily unavailable. Please try again.');
  }
  return json({ temporaryPin, mustChangeOnLogin: true });
};
