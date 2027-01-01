import { redirect } from '@sveltejs/kit';
import { roleHomePath } from '$lib/server/auth/roles';
import { getStudentContext, getStudentFeeSummary } from '$lib/server/student-data';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
  if (!locals.user) redirect(303, '/app/login');
  if (locals.user.mustChangePassword) redirect(303, '/change-password');
  if (locals.user.role !== 'student') redirect(303, roleHomePath(locals.user.role));
  const context = await getStudentContext(locals.user.sub);
  if (!context) return { ready: false as const };
  const fee = await getStudentFeeSummary(context.student);
  return {
    ready: true as const,
    name: context.user.name,
    membershipCode: context.student.membershipCode ?? context.student.id.slice(0, 8).toUpperCase(),
    libraryName: context.library.name,
    fee,
  };
};
