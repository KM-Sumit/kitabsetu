import { and, eq } from 'drizzle-orm';
import { error } from '@sveltejs/kit';
import { db } from '$lib/server/db/client';
import { libraries, studentDocuments, students } from '$lib/server/db/schema';
import { getFile } from '$lib/server/storage';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ locals, params }) => {
  if (!locals.user || locals.user.role !== 'library_admin') error(401, 'Library sign-in is required.');
  let row;
  try {
    const library = await db.query.libraries.findFirst({ where: eq(libraries.adminId, locals.user.sub), columns: { id: true } });
    if (!library) error(404, 'Library account not found.');
    [row] = await db.select({
      originalName: studentDocuments.originalName, mimeType: studentDocuments.mimeType,
      storage: studentDocuments.storage, objectKey: studentDocuments.objectKey,
    }).from(studentDocuments).innerJoin(students, eq(students.id, studentDocuments.studentId))
      .where(and(eq(studentDocuments.id, params.id), eq(students.libraryId, library.id))).limit(1);
  } catch (cause) {
    if (cause && typeof cause === 'object' && 'status' in cause) throw cause;
    console.error('Student document lookup failed:', cause);
    error(503, 'The document is temporarily unavailable.');
  }
  if (!row) error(404, 'Document not found.');
  try {
    const bytes = await getFile(row.objectKey, row.storage as 'r2' | 'local');
    const safeName = row.originalName.replace(/["\\\r\n]/g, '_');
    return new Response(Buffer.from(bytes), {
      headers: {
        'Content-Type': row.mimeType,
        'Content-Disposition': `inline; filename="${safeName}"`,
        'Cache-Control': 'private, no-store',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch (cause) {
    console.error('Student document read failed:', cause);
    error(404, 'Document file not found.');
  }
};
