import { and, desc, eq, gte, lt } from 'drizzle-orm';
import { json, type RequestHandler } from '@sveltejs/kit';
import { db } from '$lib/server/db/client';
import { libraries, loginActivity } from '$lib/server/db/schema';
import { dateInIndia } from '$lib/format';

const datePattern = /^\d{4}-\d{2}-\d{2}$/;
function validDate(value: string | null, fallback: string) {
  const candidate = value || fallback;
  const parsed = new Date(`${candidate}T12:00:00Z`);
  if (!datePattern.test(candidate) || Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== candidate) return null;
  return candidate;
}

function csvCell(value: unknown) {
  let text = value === null || value === undefined ? '' : String(value);
  if (/^[\s]*[=+@-]/.test(text)) text = `'${text}`;
  return `"${text.replaceAll('"', '""')}"`;
}

function indiaTimestamp(value: Date) {
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
  }).format(value);
}

export const GET: RequestHandler = async ({ locals, url }) => {
  if (!locals.user || !['library_admin', 'super_admin'].includes(locals.user.role)) {
    return json({ message: 'Admin access is required.' }, { status: 403 });
  }
  const today = dateInIndia();
  const thirtyDaysAgo = dateInIndia(new Date(Date.now() - 29 * 24 * 60 * 60 * 1000));
  const from = validDate(url.searchParams.get('from'), thirtyDaysAgo);
  const to = validDate(url.searchParams.get('to'), today);
  if (!from || !to || from > to) return json({ message: 'Choose a valid date range.' }, { status: 400 });
  const start = new Date(`${from}T00:00:00+05:30`);
  const end = new Date(new Date(`${to}T00:00:00+05:30`).getTime() + 24 * 60 * 60 * 1000);
  if (end.getTime() - start.getTime() > 367 * 24 * 60 * 60 * 1000) {
    return json({ message: 'Choose a date range of one year or less.' }, { status: 400 });
  }

  try {
    let libraryId: string | null = null;
    if (locals.user.role === 'library_admin') {
      const [library] = await db.select({ id: libraries.id }).from(libraries).where(eq(libraries.adminId, locals.user.sub)).limit(1);
      if (!library) return json({ message: 'Library account not found.' }, { status: 404 });
      libraryId = library.id;
    }
    const conditions = [gte(loginActivity.loggedAt, start), lt(loginActivity.loggedAt, end)];
    if (libraryId) conditions.push(eq(loginActivity.libraryId, libraryId));
    const rows = await db.select({
      id: loginActivity.id, userName: loginActivity.userName, role: loginActivity.role,
      loginIdentifier: loginActivity.loginIdentifier, loggedAt: loginActivity.loggedAt,
      ipAddress: loginActivity.ipAddress, userAgent: loginActivity.userAgent,
      libraryName: libraries.name,
    }).from(loginActivity)
      .leftJoin(libraries, eq(libraries.id, loginActivity.libraryId))
      .where(and(...conditions))
      .orderBy(desc(loginActivity.loggedAt)).limit(5000);
    const records = rows.map((row) => ({ ...row, loggedAt: row.loggedAt.toISOString() }));
    if (url.searchParams.get('format') === 'csv') {
      const header = ['Date and time (India)', 'Name', 'Role', 'Login identifier', 'Library', 'IP address', 'Device / browser'];
      const body = rows.map((row) => [indiaTimestamp(row.loggedAt), row.userName, row.role, row.loginIdentifier, row.libraryName, row.ipAddress, row.userAgent].map(csvCell).join(','));
      return new Response([header.map(csvCell).join(','), ...body].join('\r\n'), {
        headers: {
          'content-type': 'text/csv; charset=utf-8',
          'content-disposition': `attachment; filename="kitabsetu-login-activity-${from}-to-${to}.csv"`,
          'cache-control': 'private, no-store',
        },
      });
    }
    return json({ from, to, records, truncated: records.length === 5000 }, { headers: { 'cache-control': 'private, no-store' } });
  } catch (cause) {
    console.error('Login activity query failed:', cause);
    return json({ message: 'Login activity is temporarily unavailable.' }, { status: 503 });
  }
};
