import { and, eq } from 'drizzle-orm';
import { error } from '@sveltejs/kit';
import { db } from '$lib/server/db/client';
import { libraryDocuments } from '$lib/server/db/schema';
import { getStudentContext } from '$lib/server/student-data';
import { getFile } from '$lib/server/storage';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ locals, params }) => {
  if (!locals.user || locals.user.role !== 'student') error(401, 'Student sign-in is required.');
  let context;
  let row;
  try {
    context = await getStudentContext(locals.user.sub);
    if (!context) error(404, 'Student profile not found.');
    [row] = await db.select({
      title: libraryDocuments.title,
      originalName: libraryDocuments.originalName,
      mimeType: libraryDocuments.mimeType,
      storage: libraryDocuments.storage,
      objectKey: libraryDocuments.objectKey,
    }).from(libraryDocuments)
      .where(and(eq(libraryDocuments.id, params.id), eq(libraryDocuments.libraryId, context.library.id)))
      .limit(1);
  } catch (cause) {
    if (cause && typeof cause === 'object' && 'status' in cause) throw cause;
    console.error('Library document lookup failed:', cause);
    error(503, 'The document is temporarily unavailable.');
  }
  if (!row) error(404, 'Document not found.');
  try {
    const bytes = await getFile(row.objectKey, row.storage as 'r2' | 'local');
    const fallback = row.originalName || `${row.title}.pdf`;
    const filename = /\.pdf$/i.test(fallback) ? fallback : `${fallback}.pdf`;
    return new Response(Buffer.from(bytes), {
      headers: {
        'Content-Type': row.mimeType,
        'Content-Disposition': `attachment; filename="${filename.replace(/["\\\r\n]/g, '_')}"`,
        'Cache-Control': 'private, no-store',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch (cause) {
    console.error('Library document read failed:', cause);
    error(404, 'Document file not found.');
  }
};
