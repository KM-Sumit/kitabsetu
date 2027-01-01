import { getStudentContext } from '$lib/server/student-data';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
  const context = await getStudentContext(locals.user!.sub);
  if (!context) return { ready: false as const };
  return {
    ready: true as const,
    studentName: context.user.name,
    membershipCode: context.student.membershipCode ?? context.student.id.slice(0, 8).toUpperCase(),
    libraryName: context.library.name,
    libraryPlace: context.library.place,
  };
};
