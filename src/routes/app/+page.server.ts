import { redirect } from '@sveltejs/kit';
import { roleHomePath } from '$lib/server/auth/roles';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals }) => {
  if (locals.user) {
    if (locals.user.mustChangePassword) redirect(303, '/change-password');
    redirect(303, roleHomePath(locals.user.role));
  }
  return {};
};
