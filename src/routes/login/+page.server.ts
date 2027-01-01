import { fail, redirect } from '@sveltejs/kit';
import { attemptLogin, setSessionCookie } from '$lib/server/auth/login';
import { roleHomePath } from '$lib/server/auth/roles';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals, url }) => {
  if (locals.user) redirect(303, locals.user.mustChangePassword ? '/change-password' : roleHomePath(locals.user.role));
  return { registered: url.searchParams.get('registered') === '1' };
};

export const actions: Actions = {
  default: async ({ request, cookies }) => {
    const form = await request.formData();
    const outcome = await attemptLogin(
      form.get('identifier') ?? form.get('mobile') ?? '',
      form.get('password') ?? '',
    );
    if (!outcome.ok) return fail(outcome.status, { error: outcome.error });
    setSessionCookie(cookies, outcome.token);
    redirect(303, outcome.account.passwordResetRequired
      ? '/change-password'
      : roleHomePath(outcome.account.role as 'super_admin' | 'library_admin' | 'student'));
  },
};
