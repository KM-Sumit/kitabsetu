import { eq } from 'drizzle-orm';
import { db } from '$lib/server/db/client';
import { libraries } from '$lib/server/db/schema';
import { getStudentContext, getStudentNotices } from '$lib/server/student-data';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
  const context = await getStudentContext(locals.user!.sub);
  if (!context) return { ready: false as const };
  const [libraryRows, notices] = await Promise.all([
    db.select({
      name: libraries.name, place: libraries.place, floorCount: libraries.floorCount, seatCount: libraries.seatCount,
    }).from(libraries).where(eq(libraries.id, context.library.id)).limit(1),
    getStudentNotices(context.student.id, context.library.id),
  ]);
  const library = libraryRows[0];
  return {
    ready: true as const,
    student: {
      membershipCode: context.student.membershipCode ?? context.student.id.slice(0, 8).toUpperCase(),
      status: context.student.status,
      seatNumber: context.student.seatNumber,
      floorNumber: context.student.floorNumber,
      seatShift: context.student.seatShift,
    },
    library: library ?? { name: context.library.name, place: context.library.place, floorCount: 1, seatCount: 0 },
    notices,
  };
};
