import { and, eq } from 'drizzle-orm';
import { error } from '@sveltejs/kit';
import { db } from '$lib/server/db/client';
import { libraries, libraryDocuments } from '$lib/server/db/schema';
import { getFile } from '$lib/server/storage';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ locals, params, url }) => {
  if (!locals.user || locals.user.role !== 'library_admin') error(401, 'Library sign-in is required.');
  let row;
  try {
    const library = await db.query.libraries.findFirst({ where: eq(libraries.adminId, locals.user.sub), columns: { id: true } });
    if (!library) error(404, 'Library account not found.');
    [row] = await db.select({
      title: libraryDocuments.title, originalName: libraryDocuments.originalName,
      mimeType: libraryDocuments.mimeType, storage: libraryDocuments.storage, objectKey: libraryDocuments.objectKey,
    }).from(libraryDocuments)
      .where(and(eq(libraryDocuments.id, params.id), eq(libraryDocuments.libraryId, library.id))).limit(1);
  } catch (cause) {
    if (cause && typeof cause === 'object' && 'status' in cause) throw cause;
    console.error('Library document download lookup failed:', cause);
    error(503, 'The document is temporarily unavailable.');
  }
  if (!row) error(404, 'Document not found.');
  try {
    const bytes = await getFile(row.objectKey, row.storage as 'r2' | 'local');
    const fallback = row.originalName || `${row.title}.pdf`;
    const filename = /\.[a-z0-9]{3,5}$/i.test(fallback) ? fallback : `${fallback}.pdf`;
    const disposition = url.searchParams.get('download') === '1' ? 'attachment' : 'inline';
    return new Response(Buffer.from(bytes), {
      headers: {
        'Content-Type': row.mimeType,
        'Content-Disposition': `${disposition}; filename="${filename.replace(/["\\\r\n]/g, '_')}"`,
        'Cache-Control': 'private, no-store',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch (cause) {
    console.error('Library document read failed:', cause);
    error(404, 'Document file not found.');
  }
};
