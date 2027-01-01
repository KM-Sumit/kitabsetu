import { eq, sql } from 'drizzle-orm';
import { fail, redirect } from '@sveltejs/kit';
import { z } from 'zod';
import { db } from '$lib/server/db/client';
import { passwordHash, passwordVerify } from '$lib/server/auth/password';
import { roleHomePath } from '$lib/server/auth/roles';
import { signSession } from '$lib/server/auth/session';
import { users } from '$lib/server/db/schema';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals }) => {
  if (!locals.user) redirect(303, '/app/login');
  return { user: locals.user, forced: locals.user.mustChangePassword };
};

export const actions: Actions = {
  default: async ({ request, locals, cookies }) => {
    if (!locals.user) redirect(303, '/app/login');
    const forced = locals.user.mustChangePassword;
    const form = await request.formData();
    const parsed = z.object({
      currentPassword: z.string().max(128).optional().default(''),
      password: z.string().min(8, 'New password must be at least 8 characters.').max(128),
      confirm: z.string().min(8, 'Confirm your new password.').max(128),
    }).safeParse({
      currentPassword: form.get('currentPassword') ?? '',
      password: form.get('password') ?? '',
      confirm: form.get('confirm') ?? '',
    });
    if (!parsed.success) return fail(400, { error: parsed.error.issues[0]?.message || 'Check your password details.' });
    if (parsed.data.password !== parsed.data.confirm) return fail(400, { error: 'The new password and confirmation do not match.' });

    let token = '';
    let destination = roleHomePath(locals.user.role);
    let role: 'super_admin' | 'library_admin' | 'student' = locals.user.role;
    try {
      if (!forced) {
        if (!parsed.data.currentPassword) return fail(400, { error: 'Enter your current password.' });
        const account = await db.query.users.findFirst({ where: eq(users.id, locals.user.sub) });
        if (!account) return fail(404, { error: 'Account was not found.' });
        if (!(await passwordVerify(parsed.data.currentPassword, account.passwordHash))) {
          return fail(400, { error: 'Current password is not correct.' });
        }
      }
      const hash = await passwordHash(parsed.data.password);
      const [updated] = await db.update(users).set({
        passwordHash: hash, temporaryPasswordEncrypted: null, passwordResetRequired: false,
        sessionVersion: sql`${users.sessionVersion} + 1`,
      }).where(eq(users.id, locals.user.sub)).returning({
        id: users.id, role: users.role, name: users.name, sessionVersion: users.sessionVersion,
      });
      if (!updated) return fail(404, { error: 'Account was not found.' });
      role = updated.role as typeof role;
      token = await signSession({
        sub: updated.id, role, name: updated.name,
        sessionVersion: updated.sessionVersion, mustChangePassword: false,
      });
      destination = roleHomePath(role);
    } catch (error) {
      console.error('Password update failed:', error);
      return fail(503, { error: 'Your password could not be updated right now. Please try again.' });
    }
    cookies.set('kitabsetu_session', token, { path: '/', httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', maxAge: 60 * 60 * 24 * 7 });
    if (forced) redirect(303, destination);
    return { success: 'Password updated. Use your new password next time you sign in.' };
  },
};
