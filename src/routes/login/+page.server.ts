import { eq, or, sql } from 'drizzle-orm';
import { fail, redirect } from '@sveltejs/kit';
import { z } from 'zod';
import { env } from '$env/dynamic/private';
import { db } from '$lib/server/db/client';
import { users } from '$lib/server/db/schema';
import { passwordHash, passwordVerify } from '$lib/server/auth/password';
import { signSession } from '$lib/server/auth/session';
import type { Actions } from './$types';

const mobilePattern = /^(?:(?:\+91|91|0)[ -]?)?[6-9]\d{9}$/;
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const loginInput = z.object({
  identifier: z.string().trim().min(3).max(254),
  password: z.string().min(4).max(128),
});

function getAdminEmails() {
  const raw = `${env.ADMIN_EMAILS ?? ''},${env.ADMIN_EMAIL ?? ''}`;
  return raw
    .split(',')
    .map((value) => value.trim().toLowerCase())
    .filter((value) => emailPattern.test(value));
}

function safeEqual(a: string, b: string) {
  const left = new TextEncoder().encode(a);
  const right = new TextEncoder().encode(b);
  if (left.length !== right.length) return false;
  let diff = 0;
  for (let i = 0; i < left.length; i += 1) diff |= left[i] ^ right[i];
  return diff === 0;
}

async function findByEmail(email: string) {
  return db.query.users.findFirst({
    where: sql`lower(${users.email}) = ${email}`,
  });
}

async function findByMobile(mobile: string) {
  const digits = mobile.replace(/\D/g, '');
  const local = digits.slice(-10);
  return db.query.users.findFirst({
    where: or(
      eq(users.mobile, mobile),
      eq(users.mobile, local),
      eq(users.mobile, `+91${local}`),
      eq(users.mobile, `91${local}`)
    ),
  });
}

export const actions: Actions = {
  default: async ({ request, cookies }) => {
    const form = await request.formData();
    const identifier = String(form.get('identifier') ?? form.get('mobile') ?? '').trim();
    const parsed = loginInput.safeParse({ identifier, password: form.get('password') });
    if (!parsed.success) {
      return fail(400, { error: 'Enter your email/mobile number and password or PIN.' });
    }

    const isEmail = parsed.data.identifier.includes('@');
    if (isEmail && !emailPattern.test(parsed.data.identifier)) {
      return fail(400, { error: 'Enter a valid email address or mobile number.' });
    }
    if (!isEmail && !mobilePattern.test(parsed.data.identifier)) {
      return fail(400, { error: 'Enter a valid email address or mobile number.' });
    }

    const email = isEmail ? parsed.data.identifier.toLowerCase() : '';
    const adminEmails = getAdminEmails();
    const isAdminEmail = isEmail && adminEmails.includes(email);
    const adminPassword = (env.ADMIN_PASSWORD ?? '').trim();
    const adminPasswordConfigured = adminPassword.length >= 8;

    let account: Awaited<ReturnType<typeof findByEmail>> = undefined;
    let authenticated = false;
    let token = '';

    try {
      account = isEmail
        ? await findByEmail(email)
        : await findByMobile(parsed.data.identifier);

      // Admin allowlist from ADMIN_EMAILS (+ ADMIN_PASSWORD) can create/promote the super admin.
      if (isAdminEmail && adminPasswordConfigured && safeEqual(parsed.data.password, adminPassword)) {
        if (!account) {
          const id = crypto.randomUUID();
          const hash = await passwordHash(adminPassword);
          await db.insert(users).values({
            id,
            role: 'super_admin',
            name: email.split('@')[0] || 'Super Admin',
            email,
            passwordHash: hash,
            active: true,
          });
          account = await db.query.users.findFirst({ where: eq(users.id, id) });
        } else {
          await db.update(users)
            .set({ role: 'super_admin', active: true, email: account.email ?? email })
            .where(eq(users.id, account.id));
          account = { ...account, role: 'super_admin', active: true };
        }
        authenticated = true;
      } else if (account && account.active && await passwordVerify(parsed.data.password, account.passwordHash)) {
        authenticated = true;
        if (isAdminEmail && account.role !== 'super_admin') {
          await db.update(users).set({ role: 'super_admin', active: true }).where(eq(users.id, account.id));
          account = { ...account, role: 'super_admin' };
        }
      }

      if (!account || !authenticated) {
        if (isAdminEmail && !adminPasswordConfigured && !account) {
          return fail(503, { error: 'Admin login is not configured. Set ADMIN_PASSWORD (8+ characters) in the server environment.' });
        }
        return fail(401, { error: 'Account details did not match.' });
      }

      token = await signSession({
        sub: account.id,
        role: account.role as 'super_admin' | 'library_admin' | 'student',
        name: account.name,
        sessionVersion: account.sessionVersion,
        mustChangePassword: account.passwordResetRequired,
      });
    } catch (cause) {
      console.error('Login failed:', cause instanceof Error ? cause.message : 'Unknown error');
      return fail(503, { error: 'Sign-in is temporarily unavailable. Please try again in a moment.' });
    }

    cookies.set('kitabsetu_session', token, {
      path: '/',
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      maxAge: 60 * 60 * 24 * 7,
    });
    redirect(303, account.passwordResetRequired
      ? '/change-password'
      : account.role === 'student'
        ? '/student'
        : account.role === 'super_admin'
          ? '/super-admin'
          : '/admin');
  },
};
