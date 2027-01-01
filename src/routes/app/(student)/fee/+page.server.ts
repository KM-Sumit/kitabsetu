import { getStudentContext, getStudentFeeSummary } from '$lib/server/student-data';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
  const context = await getStudentContext(locals.user!.sub);
  if (!context) return { ready: false as const, fee: null, libraryName: '' };
  const fee = await getStudentFeeSummary(context.student);
  return { ready: true as const, fee, libraryName: context.library.name };
};
