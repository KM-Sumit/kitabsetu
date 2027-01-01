import { and, eq } from 'drizzle-orm';
import { error } from '@sveltejs/kit';
import { db } from '$lib/server/db/client';
import { studentDocuments, students } from '$lib/server/db/schema';
import { getFile } from '$lib/server/storage';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ locals, params }) => {
  if (!locals.user || locals.user.role !== 'student') error(401, 'Student sign-in is required.');
  let row;
  try {
    [row] = await db.select({
      originalName: studentDocuments.originalName,
      mimeType: studentDocuments.mimeType,
      storage: studentDocuments.storage,
      objectKey: studentDocuments.objectKey,
    }).from(studentDocuments)
      .innerJoin(students, eq(students.id, studentDocuments.studentId))
      .where(and(eq(studentDocuments.id, params.id), eq(students.userId, locals.user.sub)))
      .limit(1);
  } catch (cause) {
    console.error('Student document lookup failed:', cause);
    error(503, 'The file is temporarily unavailable.');
  }
  if (!row) error(404, 'File not found.');
  try {
    const bytes = await getFile(row.objectKey, row.storage as 'r2' | 'local');
    const safeName = row.originalName.replace(/[\\/:*?"<>|\r\n]/g, '_');
    return new Response(Buffer.from(bytes), {
      headers: {
        'Content-Type': row.mimeType,
        'Content-Disposition': `inline; filename="${safeName.replace(/"/g, '')}"`,
        'Cache-Control': 'private, no-store',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch (cause) {
    console.error('Student document read failed:', cause);
    error(404, 'File not found.');
  }
};
