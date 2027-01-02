import { fail, redirect } from '@sveltejs/kit';
import { attemptLogin, setSessionCookie } from '$lib/server/auth/login';
import { roleHomePath } from '$lib/server/auth/roles';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals, url }) => {
  if (locals.user) {
    if (locals.user.mustChangePassword) redirect(303, '/change-password');
    redirect(303, roleHomePath(locals.user.role));
  }
  return {
    registered: url.searchParams.get('registered') === '1',
    role: url.searchParams.get('role') === 'team' ? ('team' as const) : ('student' as const),
  };
};

export const actions: Actions = {
  default: async ({ request, cookies, getClientAddress }) => {
    const form = await request.formData();
    const identifier = String(form.get('identifier') ?? '');
    let ipAddress: string | null = null;
    try { ipAddress = getClientAddress(); } catch { /* Login still works when a proxy does not expose the remote address. */ }
    const outcome = await attemptLogin(identifier, form.get('password') ?? '', {
      ipAddress, userAgent: request.headers.get('user-agent'),
    });
    if (!outcome.ok) return fail(outcome.status, { error: outcome.error, identifier });
    setSessionCookie(cookies, outcome.token);
    redirect(303, outcome.account.passwordResetRequired
      ? '/change-password'
      : roleHomePath(outcome.account.role as 'super_admin' | 'library_admin' | 'student'));
  },
};
