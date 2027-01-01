import { redirect } from '@sveltejs/kit';
import { roleHomePath } from '$lib/server/auth/roles';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = ({ locals }) => {
  if (!locals.user) redirect(303, '/app/login');
  if (locals.user.mustChangePassword) redirect(303, '/change-password');
  if (locals.user.role !== 'student') redirect(303, roleHomePath(locals.user.role));
  return { appUser: locals.user };
};
