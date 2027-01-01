import { randomBytes } from 'node:crypto';
import { eq, sql } from 'drizzle-orm';
import { error, json } from '@sveltejs/kit';
import { db } from '$lib/server/db/client';
import { users } from '$lib/server/db/schema';
import { passwordHash } from '$lib/server/auth/password';
import { encryptTemporaryPassword } from '$lib/server/auth/temporary-password';
import type { RequestHandler } from './$types';

export const POST: RequestHandler = async ({ locals, params }) => {
  if (!locals.user || locals.user.mustChangePassword || locals.user.role !== 'super_admin') error(403, 'Platform access is required.');
  let account;
  try {
    account = await db.query.users.findFirst({ where: eq(users.id, params.id), columns: { id: true, role: true } });
  } catch (cause) {
    console.error('Library account lookup failed:', cause);
    error(503, 'Password reset is temporarily unavailable. Please try again.');
  }
  if (!account || account.role !== 'library_admin') error(404, 'Library account was not found.');
  const temporaryPassword = randomBytes(9).toString('base64url');
  try {
    const passwordHashValue = await passwordHash(temporaryPassword);
    const temporaryPasswordEncrypted = encryptTemporaryPassword(temporaryPassword);
    await db.update(users).set({
      passwordHash: passwordHashValue,
      temporaryPasswordEncrypted,
      passwordResetRequired: true,
      sessionVersion: sql`${users.sessionVersion} + 1`,
    }).where(eq(users.id, account.id));
  } catch (cause) {
    console.error('Library account password reset failed:', cause);
    error(503, 'Password reset is temporarily unavailable. Please try again.');
  }
  return json({ temporaryPassword, mustChangeOnLogin: true });
};
