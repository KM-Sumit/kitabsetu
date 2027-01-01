import { redirect } from '@sveltejs/kit';
import { roleHomePath } from '$lib/server/auth/roles';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals }) => {
  if (!locals.user) redirect(303, '/app/login');
  if (locals.user.mustChangePassword) redirect(303, '/change-password');
  if (locals.user.role !== 'student') redirect(303, roleHomePath(locals.user.role));
  redirect(303, '/app/home');
};
