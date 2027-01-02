import { json } from '@sveltejs/kit';
import { eq } from 'drizzle-orm';
import { db } from '$lib/server/db/client';
import { libraries } from '$lib/server/db/schema';
import { attendanceQrImage, attendanceQrPayload } from '$lib/server/attendance-qr';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ locals }) => {
  if (!locals.user || locals.user.role !== 'library_admin') return json({ message: 'Library admin access is required.' }, { status: 403 });
  try {
    const [library] = await db.select({ id: libraries.id, publicCode: libraries.publicCode, name: libraries.name })
      .from(libraries).where(eq(libraries.adminId, locals.user.sub)).limit(1);
    if (!library) return json({ message: 'Library account not found.' }, { status: 404 });
    const qrPayload = attendanceQrPayload(library.id);
    const qrDataUrl = await attendanceQrImage(qrPayload);
    return json({ libraryId: library.id, libraryName: library.name, publicCode: library.publicCode, qrPayload, qrDataUrl }, { headers: { 'cache-control': 'private, no-store' } });
  } catch (error) {
    console.error('Attendance QR generation failed:', error);
    return json({ message: 'Attendance QR is temporarily unavailable.' }, { status: 503 });
  }
};
