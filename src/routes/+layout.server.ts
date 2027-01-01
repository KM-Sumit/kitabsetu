import { roleHomePath } from '$lib/server/auth/roles';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = ({ locals }) => ({
  signedIn: Boolean(locals.user),
  mustChangePassword: locals.user?.mustChangePassword ?? false,
  homePath: locals.user ? roleHomePath(locals.user.role) : '/app/login',
});
