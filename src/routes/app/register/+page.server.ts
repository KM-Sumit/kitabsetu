import { redirect } from '@sveltejs/kit';
import { eq } from 'drizzle-orm';
import { env } from '$env/dynamic/private';
import { db } from '$lib/server/db/client';
import { libraries } from '$lib/server/db/schema';
import { roleHomePath } from '$lib/server/auth/roles';
import { monthlyLibraryFee } from '$lib/server/student-data';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
  if (locals.user) {
    if (locals.user.mustChangePassword) redirect(303, '/change-password');
    redirect(303, roleHomePath(locals.user.role));
  }
  const fee = monthlyLibraryFee();
  const razorpayConfigured = Boolean(env.RAZORPAY_KEY_ID && env.RAZORPAY_KEY_SECRET);
  try {
    const rows = await db.select({ id: libraries.id, name: libraries.name, place: libraries.place })
      .from(libraries).where(eq(libraries.status, 'approved'));
    return { libraries: rows, fee, razorpayConfigured, serviceAvailable: true };
  } catch (error) {
    console.error('Registration library lookup failed:', error);
    return { libraries: [], fee, razorpayConfigured, serviceAvailable: false };
  }
};
