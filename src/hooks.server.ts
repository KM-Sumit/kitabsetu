import { json, redirect, type Handle } from '@sveltejs/kit';
import { eq } from 'drizzle-orm';
import { readSession } from '$lib/server/auth/session';
import { db } from '$lib/server/db/client';
import { users } from '$lib/server/db/schema';
import { recordHttpRequest } from '$lib/server/metrics';

function thrownStatus(cause: unknown) {
  if (cause && typeof cause === 'object' && 'status' in cause) {
    const status = Number((cause as { status?: unknown }).status);
    if (Number.isInteger(status) && status >= 100 && status <= 599) return status;
  }
  return 500;
}

export const handle: Handle = async ({ event, resolve }) => {
  const startedAt = performance.now();
  let pageStatus = 500;
  const shouldRecord = event.url.pathname !== '/api/metrics';

  try {
    const token = event.cookies.get('kitabsetu_session');
    const claims = token ? await readSession(token) : null;
    if (claims) {
      try {
        const current = await db.query.users.findFirst({ where: eq(users.id, claims.sub), columns: { id: true, role: true, name: true, active: true, sessionVersion: true, passwordResetRequired: true } });
        const validRole = current?.role === 'super_admin' || current?.role === 'library_admin' || current?.role === 'student';
        event.locals.user = current && validRole && current.active && current.sessionVersion === claims.sessionVersion
          ? { sub: current.id, role: current.role as typeof claims.role, name: current.name, sessionVersion: current.sessionVersion, mustChangePassword: current.passwordResetRequired }
          : null;
        if (!event.locals.user) event.cookies.delete('kitabsetu_session', { path: '/' });
      } catch (error) {
        console.error('Session user lookup failed:', error);
        event.locals.user = null;
        event.cookies.delete('kitabsetu_session', { path: '/' });
      }
    } else {
      event.locals.user = null;
      if (token) event.cookies.delete('kitabsetu_session', { path: '/' });
    }
    const pathname = event.url.pathname;
    const allowedDuringPasswordChange = pathname === '/change-password'
      || pathname === '/api/logout'
      || pathname === '/api/health'
      || pathname === '/api/metrics'
      || pathname.startsWith('/_app/');
    if (event.locals.user?.mustChangePassword && !allowedDuringPasswordChange) {
      if (event.url.pathname.startsWith('/api/')) {
        const response = json({ message: 'Change your temporary password before continuing.' }, { status: 403 });
        pageStatus = response.status;
        return response;
      }
      pageStatus = 303;
      redirect(303, '/change-password');
    }
    const response = await resolve(event);
    pageStatus = response.status;
    return response;
  } catch (cause) {
    pageStatus = thrownStatus(cause);
    throw cause;
  } finally {
    if (shouldRecord) {
      const route = event.route?.id ?? (event.url.pathname.startsWith('/_app/') ? '/_app' : 'unmatched');
      recordHttpRequest(event.request.method, route, pageStatus, (performance.now() - startedAt) / 1000);
    }
  }
};
