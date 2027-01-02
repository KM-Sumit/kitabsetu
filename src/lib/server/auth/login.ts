import { eq, sql } from 'drizzle-orm';
import type { Cookies } from '@sveltejs/kit';
import { z } from 'zod';
import { env } from '$env/dynamic/private';
import { db } from '$lib/server/db/client';
import { libraries, loginActivity, students, users } from '$lib/server/db/schema';
import { passwordHash, passwordVerify } from '$lib/server/auth/password';
import { signSession } from '$lib/server/auth/session';

export const mobilePattern = /^(?:(?:\+91|91|0)[ -]?)?[6-9]\d{9}$/;
export const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const loginInput = z.object({
  identifier: z.string().trim().min(3).max(254),
  password: z.string().min(4).max(128),
});

const LOGIN_WINDOW_MS = 10 * 60 * 1000;
const MAX_LOGIN_FAILURES = 10;
const loginAttempts = new Map<string, { failures: number; resetAt: number }>();

type ParsedIdentifier =
  | { kind: 'email'; value: string; email: string }
  | { kind: 'mobile'; value: string; local: string }
  | { kind: 'username'; value: string; username: string };

function parseIdentifier(raw: string): ParsedIdentifier | null {
  const value = raw.trim();
  if (!value) return null;

  if (value.includes('@')) {
    if (!emailPattern.test(value)) return null;
    return { kind: 'email', value, email: value.toLowerCase() };
  }

  // Mobile numbers may arrive as 9876543210, +91 98765 43210, 098765-43210, etc.
  if (/^[+\d][\d\s().-]*$/.test(value)) {
    const digits = value.replace(/\D/g, '');
    let local = digits;
    if (digits.length === 12 && digits.startsWith('91')) local = digits.slice(2);
    else if (digits.length === 11 && digits.startsWith('0')) local = digits.slice(1);
    else if (digits.length === 13 && digits.startsWith('091')) local = digits.slice(3);
    if (/^[6-9]\d{9}$/.test(local)) return { kind: 'mobile', value, local };
    if (!/[A-Za-z]/.test(value)) return null;
  }

  // Legacy KitabSetu accounts (for example the initial platform account) used a username.
  if (/^[^\s@]{3,64}$/.test(value)) {
    return { kind: 'username', value, username: value.toLowerCase() };
  }
  return null;
}

function loginAttemptKey(identifier: ParsedIdentifier) {
  if (identifier.kind === 'email') return `email:${identifier.email}`;
  if (identifier.kind === 'mobile') return `mobile:${identifier.local}`;
  return `username:${identifier.username}`;
}

function isLoginRateLimited(key: string) {
  const entry = loginAttempts.get(key);
  if (!entry) return false;
  if (entry.resetAt <= Date.now()) {
    loginAttempts.delete(key);
    return false;
  }
  return entry.failures >= MAX_LOGIN_FAILURES;
}

function recordLoginFailure(key: string) {
  const now = Date.now();
  const existing = loginAttempts.get(key);
  if (!existing || existing.resetAt <= now) {
    loginAttempts.set(key, { failures: 1, resetAt: now + LOGIN_WINDOW_MS });
  } else {
    existing.failures += 1;
  }
  if (loginAttempts.size > 5000) {
    for (const [attemptKey, entry] of loginAttempts) {
      if (entry.resetAt <= now) loginAttempts.delete(attemptKey);
    }
  }
}

function envString(...keys: string[]) {
  const source = env as Record<string, string | undefined>;
  for (const key of keys) {
    const value = source[key]?.trim();
    if (value) return value;
  }
  return '';
}

function getAdminEmails() {
  const raw = [
    envString('ADMIN_EMAILS'),
    envString('ADMIN_EMAIL'),
    envString('SUPERADMIN_EMAIL'),
    envString('SUPER_ADMIN_EMAIL'),
  ].join(',');
  return raw
    .split(',')
    .map((value) => value.trim().toLowerCase())
    .filter((value) => emailPattern.test(value));
}

function getAdminPasswords() {
  return [...new Set(
    ['ADMIN_PASSWORD', 'SUPERADMIN_PASSWORD', 'SUPER_ADMIN_PASSWORD']
      .map((key) => envString(key))
      .filter((value) => value.length >= 8),
  )];
}

function getLegacyAdminUsername(hasAdminPassword: boolean) {
  const configured = envString('SUPERADMIN_USERNAME', 'SUPER_ADMIN_USERNAME', 'ADMIN_USERNAME');
  if (configured) return configured.toLowerCase();
  // The previous server defaulted the initial platform account username to `superadmin`.
  return hasAdminPassword ? 'superadmin' : '';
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
  return db.query.users.findFirst({ where: sql`lower(${users.email}) = ${email}` });
}

async function findByMobile(local: string) {
  // Normalize stored numbers in SQL so numbers saved with +91, 0, spaces or dashes still match.
  return db.query.users.findFirst({
    where: sql`right(regexp_replace(coalesce(${users.mobile}, ''), '[^0-9]', '', 'g'), 10) = ${local}`,
  });
}

async function findByUsername(username: string) {
  return db.query.users.findFirst({ where: sql`lower(${users.username}) = ${username}` });
}

async function findAccount(identifier: ParsedIdentifier) {
  if (identifier.kind === 'email') return findByEmail(identifier.email);
  if (identifier.kind === 'mobile') return findByMobile(identifier.local);
  return findByUsername(identifier.username);
}

export type LoginAccount = NonNullable<Awaited<ReturnType<typeof findByEmail>>>;
export type LoginOutcome =
  | { ok: true; account: LoginAccount; token: string }
  | { ok: false; status: number; error: string };

export type LoginActivityMetadata = { ipAddress?: string | null; userAgent?: string | null };

async function recordSuccessfulLogin(account: LoginAccount, loginIdentifier: string, metadata: LoginActivityMetadata) {
  try {
    let libraryId: string | null = null;
    if (account.role === 'library_admin') {
      const [library] = await db.select({ id: libraries.id }).from(libraries).where(eq(libraries.adminId, account.id)).limit(1);
      libraryId = library?.id ?? null;
    } else if (account.role === 'student') {
      const [student] = await db.select({ libraryId: students.libraryId }).from(students)
        .where(eq(students.userId, account.id)).orderBy(sql`${students.requestedAt} desc`).limit(1);
      libraryId = student?.libraryId ?? null;
    }
    await db.insert(loginActivity).values({
      id: crypto.randomUUID(), userId: account.id, libraryId, userName: account.name, role: account.role,
      loginIdentifier: loginIdentifier.slice(0, 254), ipAddress: metadata.ipAddress?.slice(0, 64) || null,
      userAgent: metadata.userAgent?.slice(0, 512) || null,
    });
  } catch (cause) {
    // Login audit is best-effort: a tracking outage must never lock out a valid account.
    console.error('Successful sign-in audit could not be recorded:', cause instanceof Error ? cause.message : 'Unknown error');
  }
}

export async function attemptLogin(rawIdentifier: unknown, rawPassword: unknown, metadata: LoginActivityMetadata = {}): Promise<LoginOutcome> {
  const identifierText = String(rawIdentifier ?? '').trim();
  const parsed = loginInput.safeParse({ identifier: identifierText, password: rawPassword });
  if (!parsed.success) {
    return { ok: false, status: 400, error: 'Enter your email, mobile number or username and password or PIN.' };
  }

  const identifier = parseIdentifier(parsed.data.identifier);
  if (!identifier) {
    return { ok: false, status: 400, error: 'Enter a valid email address, mobile number or username.' };
  }

  const attemptKey = loginAttemptKey(identifier);
  if (isLoginRateLimited(attemptKey)) {
    return { ok: false, status: 429, error: 'Too many sign-in attempts. Please wait a few minutes and try again.' };
  }

  const adminEmails = getAdminEmails();
  const adminPasswords = getAdminPasswords();
  const adminUsername = getLegacyAdminUsername(adminPasswords.length > 0);
  const isAllowlistedAdmin = (identifier.kind === 'email' && adminEmails.includes(identifier.email))
    || (identifier.kind === 'username' && adminUsername !== '' && identifier.username === adminUsername);
  const matchingAdminPassword = isAllowlistedAdmin
    ? adminPasswords.find((candidate) => safeEqual(parsed.data.password, candidate))
    : undefined;

  let account: Awaited<ReturnType<typeof findByEmail>> = undefined;
  let authenticated = false;
  let token = '';

  try {
    account = await findAccount(identifier);

    // An allowlisted email/username + configured server password can create or promote the platform owner account.
    if (isAllowlistedAdmin && matchingAdminPassword) {
      if (!account) {
        const id = crypto.randomUUID();
        const hash = await passwordHash(matchingAdminPassword);
        await db.insert(users).values({
          id,
          role: 'super_admin',
          name: identifier.kind === 'email' ? (identifier.email.split('@')[0] || 'Platform Team') : 'Platform Team',
          email: identifier.kind === 'email' ? identifier.email : null,
          username: identifier.kind === 'username' ? identifier.username : null,
          passwordHash: hash,
          active: true,
        });
        account = await db.query.users.findFirst({ where: eq(users.id, id) });
      } else {
        await db.update(users).set({ role: 'super_admin', active: true }).where(eq(users.id, account.id));
        account = { ...account, role: 'super_admin', active: true };
      }
      authenticated = true;
    } else if (account && await passwordVerify(parsed.data.password, account.passwordHash)) {
      if (!account.active) {
        console.warn('Sign-in blocked: account is inactive.');
        return { ok: false, status: 403, error: 'Your account is waiting for library approval.' };
      }
      authenticated = true;
      if (isAllowlistedAdmin && account.role !== 'super_admin') {
        await db.update(users).set({ role: 'super_admin', active: true }).where(eq(users.id, account.id));
        account = { ...account, role: 'super_admin' };
      }
    }

    if (!account || !authenticated) {
      if (isAllowlistedAdmin && adminPasswords.length === 0 && !account) {
        console.error('Sign-in is not configured: platform password is missing or shorter than 8 characters.');
        return { ok: false, status: 503, error: 'Sign-in is temporarily unavailable. Please try again later.' };
      }
      console.warn(account ? 'Sign-in failed: password did not match.' : `Sign-in failed: no account found for ${identifier.kind} identifier.`);
      recordLoginFailure(attemptKey);
      return { ok: false, status: 401, error: 'Account details did not match.' };
    }

    token = await signSession({
      sub: account.id,
      role: account.role as 'super_admin' | 'library_admin' | 'student',
      name: account.name,
      sessionVersion: account.sessionVersion,
      mustChangePassword: account.passwordResetRequired,
    });
    loginAttempts.delete(attemptKey);
    await recordSuccessfulLogin(account, identifierText, metadata);
  } catch (cause) {
    console.error('Login failed:', cause instanceof Error ? cause.message : 'Unknown error');
    return { ok: false, status: 503, error: 'Sign-in is temporarily unavailable. Please try again in a moment.' };
  }

  return { ok: true, account, token };
}

export function setSessionCookie(cookies: Cookies, token: string) {
  cookies.set('kitabsetu_session', token, {
    path: '/',
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: 60 * 60 * 24 * 7,
  });
}
