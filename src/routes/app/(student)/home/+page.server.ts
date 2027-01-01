import { getStudentDashboard } from '$lib/server/student-data';
import { greetingInIndia } from '$lib/format';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
  const dashboard = await getStudentDashboard(locals.user!.sub);
  if (!dashboard) return { ready: false as const };
  return {
    ready: true as const,
    ...dashboard,
    greeting: greetingInIndia(),
  };
};
