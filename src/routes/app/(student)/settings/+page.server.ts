import { eq } from 'drizzle-orm';
import { fail } from '@sveltejs/kit';
import { z } from 'zod';
import { db } from '$lib/server/db/client';
import { students, users } from '$lib/server/db/schema';
import { passwordHash, passwordVerify } from '$lib/server/auth/password';
import { setSessionCookie } from '$lib/server/auth/login';
import { signSession } from '$lib/server/auth/session';
import { getStudentContext } from '$lib/server/student-data';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
  const context = await getStudentContext(locals.user!.sub);
  if (!context) return { ready: false as const, whatsappOptIn: false, mobile: '' };
  return {
    ready: true as const,
    whatsappOptIn: context.student.whatsappOptIn,
    mobile: context.user.mobile ?? '',
    libraryName: context.library.name,
  };
};

export const actions: Actions = {
  changePassword: async ({ request, locals, cookies }) => {
    if (!locals.user || locals.user.role !== 'student') return fail(403, { passwordError: 'Student access is required.' });
    const form = await request.formData();
    const parsed = z.object({
      currentPassword: z.string().min(1, 'Enter your current password.'),
      newPassword: z.string().min(6, 'New password must be at least 6 characters.').max(128),
      confirmPassword: z.string().min(1, 'Confirm your new password.'),
    }).safeParse({
      currentPassword: form.get('currentPassword') ?? '',
      newPassword: form.get('newPassword') ?? '',
      confirmPassword: form.get('confirmPassword') ?? '',
    });
    if (!parsed.success) return fail(400, { passwordError: parsed.error.issues[0]?.message || 'Check your password details.' });
    if (parsed.data.newPassword !== parsed.data.confirmPassword) {
      return fail(400, { passwordError: 'New password and confirmation do not match.' });
    }
    let account;
    try {
      account = await db.query.users.findFirst({ where: eq(users.id, locals.user.sub) });
    } catch (cause) {
      console.error('Password change account lookup failed:', cause);
      return fail(503, { passwordError: 'Password change is temporarily unavailable. Please try again.' });
    }
    if (!account) return fail(404, { passwordError: 'Account not found.' });
    if (!(await passwordVerify(parsed.data.currentPassword, account.passwordHash))) {
      return fail(400, { passwordError: 'Current password is not correct.' });
    }
    try {
      const hash = await passwordHash(parsed.data.newPassword);
      const [updated] = await db.update(users).set({
        passwordHash: hash, passwordResetRequired: false, sessionVersion: account.sessionVersion + 1,
      }).where(eq(users.id, account.id)).returning({
        id: users.id, role: users.role, name: users.name, sessionVersion: users.sessionVersion, passwordResetRequired: users.passwordResetRequired,
      });
      if (!updated) throw new Error('Account update returned no row.');
      const token = await signSession({
        sub: updated.id,
        role: updated.role as 'student',
        name: updated.name,
        sessionVersion: updated.sessionVersion,
        mustChangePassword: updated.passwordResetRequired,
      });
      setSessionCookie(cookies, token);
    } catch (cause) {
      console.error('Password change failed:', cause);
      return fail(503, { passwordError: 'Password could not be changed right now. Please try again.' });
    }
    return { passwordSuccess: 'Password updated. Use your new password next time you sign in.' };
  },

  updatePreferences: async ({ request, locals }) => {
    if (!locals.user || locals.user.role !== 'student') return fail(403, { prefError: 'Student access is required.' });
    const form = await request.formData();
    const optedIn = form.get('whatsappOptIn') === 'on';
    try {
      const context = await getStudentContext(locals.user.sub);
      if (!context) return fail(404, { prefError: 'Student profile not found.' });
      await db.update(students).set({ whatsappOptIn: optedIn }).where(eq(students.id, context.student.id));
    } catch (cause) {
      console.error('Preference update failed:', cause);
      return fail(503, { prefError: 'Preferences could not be saved right now. Please try again.' });
    }
    return { prefSuccess: optedIn ? 'WhatsApp fee reminders are on.' : 'WhatsApp fee reminders are off.' };
  },
};
