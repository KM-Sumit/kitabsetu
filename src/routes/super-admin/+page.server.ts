import { randomBytes, randomUUID } from 'node:crypto';
import { and, asc, desc, eq, ilike, inArray, isNotNull, or, sql, type SQL } from 'drizzle-orm';
import { fail, redirect } from '@sveltejs/kit';
import { z } from 'zod';
import { env } from '$env/dynamic/private';
import { db } from '$lib/server/db/client';
import {
  feePayments, homepageSlideRequests, libraries, libraryFloorColumns, libraryFloors, students, subscriptions, userAlerts, users,
} from '$lib/server/db/schema';
import { roleHomePath } from '$lib/server/auth/roles';
import { emailPattern, mobilePattern } from '$lib/server/auth/login';
import { passwordHash } from '$lib/server/auth/password';
import { decryptTemporaryPassword, encryptTemporaryPassword } from '$lib/server/auth/temporary-password';
import { addMonths, dateInIndia, feeMonthInIndia } from '$lib/format';
import type { Actions, PageServerLoad } from './$types';

type Tab = 'overview' | 'libraries' | 'accounts' | 'students' | 'subscriptions' | 'slides' | 'profile';

const tabs: Tab[] = ['overview', 'libraries', 'accounts', 'students', 'subscriptions', 'slides', 'profile'];
const parseTab = (value: string | null): Tab => (tabs.includes(value as Tab) ? (value as Tab) : 'overview');
const actionFail = (tab: Tab, status: number, error: string) => fail(status, { tab, error, success: null as string | null });
const actionOk = (tab: Tab, success: string) => ({ tab, error: null as string | null, success });

class ActionError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

function denied(locals: App.Locals, tab: Tab) {
  if (!locals.user) return actionFail(tab, 401, 'Platform access is required.');
  if (locals.user.mustChangePassword) return actionFail(tab, 403, 'Change your temporary password before continuing.');
  if (locals.user.role !== 'super_admin') return actionFail(tab, 403, 'Platform access is required.');
  return null;
}

function firstIssue(error: z.ZodError, fallback: string) {
  return error.issues[0]?.message || fallback;
}

function normalizeIndianMobile(value: string) {
  if (!mobilePattern.test(value)) return null;
  return `+91${value.replace(/\D/g, '').slice(-10)}`;
}

function isUniqueViolation(cause: unknown) {
  return Boolean(cause && typeof cause === 'object' && 'code' in cause && String((cause as { code?: unknown }).code) === '23505');
}

function postgresErrorMetadata(cause: unknown) {
  if (!cause || typeof cause !== 'object') return { code: '', constraint: '', table: '' };
  const record = cause as { code?: unknown; constraint_name?: unknown; constraint?: unknown; table_name?: unknown; table?: unknown };
  return {
    code: typeof record.code === 'string' ? record.code : '',
    constraint: typeof record.constraint_name === 'string' ? record.constraint_name : typeof record.constraint === 'string' ? record.constraint : '',
    table: typeof record.table_name === 'string' ? record.table_name : typeof record.table === 'string' ? record.table : '',
  };
}

const dateOnly = z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/, 'Enter a valid date.')
  .refine((value) => !Number.isNaN(Date.parse(`${value}T12:00:00Z`)), 'Enter a valid date.');

const slideIdSchema = z.string().trim().min(1).max(100);
const parseSlideId = (form: FormData) => {
  const parsed = slideIdSchema.safeParse(form.get('slideId'));
  return parsed.success ? parsed.data : null;
};

const createLibrarySchema = z.object({
  libraryName: z.string().trim().min(2, 'Enter a library name with at least 2 characters.').max(120),
  place: z.string().trim().min(2, 'Enter the library location.').max(160),
  seatCount: z.coerce.number().int('Enter a whole number of seats.').min(1, 'Seat capacity must be at least 1.').max(5000, 'Seat capacity cannot exceed 5000.'),
  adminName: z.string().trim().min(2, 'Enter the library contact name.').max(100),
  adminEmail: z.string().trim().max(254).refine((value) => !value || emailPattern.test(value), 'Enter a valid contact email address.'),
  adminMobile: z.string().trim().max(20).refine((value) => !value || mobilePattern.test(value), 'Enter a valid Indian mobile number.'),
  adminUsername: z.string().trim().max(64).refine((value) => !value || /^[a-z0-9][a-z0-9._-]{2,63}$/i.test(value), 'Username must be 3–64 characters using letters, numbers, dots, dashes or underscores.'),
  adminPassword: z.string().min(8, 'Temporary password must be at least 8 characters.').max(128),
  subscriptionPlan: z.string().trim().min(1, 'Enter a subscription plan name.').max(80),
  subscriptionAmount: z.coerce.number().min(0, 'Subscription amount cannot be negative.').max(1_000_000_000),
  subscriptionMonths: z.coerce.number().int('Enter a whole number of months.').min(1, 'Subscription term must be at least 1 month.').max(36, 'Subscription term cannot exceed 36 months.'),
  paymentStatus: z.enum(['paid', 'pending']),
});

const subscriptionSchema = z.object({
  libraryId: z.string().trim().min(1).max(100),
  plan: z.string().trim().min(1, 'Enter a subscription plan name.').max(80),
  amount: z.coerce.number().min(0, 'Subscription amount cannot be negative.').max(1_000_000_000),
  startsOn: dateOnly,
  months: z.coerce.number().int('Enter a whole number of months.').min(1, 'Subscription term must be at least 1 month.').max(36, 'Subscription term cannot exceed 36 months.'),
  paymentStatus: z.enum(['paid', 'pending']),
});

const libraryStatusSchema = z.object({
  libraryId: z.string().trim().min(1).max(100),
  status: z.enum(['approved', 'suspended', 'rejected']),
});

const seatCountSchema = z.object({
  libraryId: z.string().trim().min(1).max(100),
  seatCount: z.coerce.number().int('Enter a whole number of seats.').min(1, 'Seat capacity must be at least 1.').max(5000, 'Seat capacity cannot exceed 5000.'),
});

const accountStatusSchema = z.object({
  accountId: z.string().trim().min(1).max(100),
  active: z.enum(['true', 'false']),
});

const studentFeeSchema = z.object({
  libraryId: z.string().trim().min(1).max(100),
  studentId: z.string().trim().min(1).max(100),
  monthlyFee: z.coerce.number().min(0, 'Monthly fee cannot be negative.').max(10_000_000, 'Monthly fee is too large.'),
});

const alertSchema = z.object({ alertId: z.string().trim().min(1).max(100) });

export const load: PageServerLoad = async ({ locals, url }) => {
  if (!locals.user) redirect(303, '/app/login');
  if (locals.user.mustChangePassword) redirect(303, '/change-password');
  if (locals.user.role !== 'super_admin') redirect(303, roleHomePath(locals.user.role));

  const tab = parseTab(url.searchParams.get('tab'));
  const libraryFilter = (url.searchParams.get('library') ?? '').trim().slice(0, 100);
  const search = (url.searchParams.get('q') ?? '').trim().slice(0, 100);
  const selectedSubscriptionLibrary = (url.searchParams.get('libraryId') ?? '').trim().slice(0, 100);
  const today = dateInIndia();
  const feeMonth = feeMonthInIndia();
  const soonDate = dateInIndia(new Date(Date.now() + 7 * 24 * 60 * 60 * 1000));
  const configuredAmount = Number(env.PAYMENT_BASIC_AMOUNT_INR || 1);
  const defaultSubscriptionAmount = Number.isFinite(configuredAmount) && configuredAmount >= 0 ? configuredAmount : 1;
  const fallbackProfile = { id: locals.user.sub, name: locals.user.name, email: null, username: null, mobile: null, createdAt: null as Date | null };

  try {
    const studentConditions: SQL[] = [];
    if (libraryFilter) studentConditions.push(eq(students.libraryId, libraryFilter));
    if (search) {
      const pattern = `%${search.replace(/[\\%_]/g, '\\$&')}%`;
      const searchCondition = or(ilike(users.name, pattern), ilike(users.mobile, pattern), ilike(users.email, pattern));
      if (searchCondition) studentConditions.push(searchCondition);
    }

    const [
      admins, platformAccounts, libraryRows, studentStats, occupiedRows, feeRows, subscriptionRows, profileRows,
    ] = await Promise.all([
      db.select({
        id: users.id, name: users.name, email: users.email, username: users.username, mobile: users.mobile,
        active: users.active, createdAt: users.createdAt, temporaryPasswordEncrypted: users.temporaryPasswordEncrypted,
        libraryId: libraries.id, libraryName: libraries.name, libraryStatus: libraries.status,
      }).from(users).leftJoin(libraries, eq(libraries.adminId, users.id))
        .where(eq(users.role, 'library_admin')).orderBy(asc(users.name)),
      db.select({
        id: users.id, name: users.name, email: users.email, username: users.username, mobile: users.mobile,
        active: users.active, createdAt: users.createdAt,
      }).from(users).where(eq(users.role, 'super_admin')).orderBy(asc(users.name)),
      db.select({
        id: libraries.id, publicCode: libraries.publicCode, name: libraries.name, place: libraries.place,
        seatCount: libraries.seatCount, floorCount: libraries.floorCount, status: libraries.status,
        subscriptionStatus: libraries.subscriptionStatus, expiryDate: libraries.expiryDate,
        submittedAt: libraries.submittedAt, reviewedAt: libraries.reviewedAt,
        adminId: libraries.adminId, adminName: users.name, adminEmail: users.email,
        adminUsername: users.username, adminMobile: users.mobile, adminActive: users.active,
        adminTemporaryPasswordEncrypted: users.temporaryPasswordEncrypted,
      }).from(libraries).innerJoin(users, eq(users.id, libraries.adminId)).orderBy(asc(libraries.name)),
      db.select({
        libraryId: students.libraryId, status: students.status,
        count: sql<number>`count(*)::int`,
      }).from(students).groupBy(students.libraryId, students.status),
      db.select({
        libraryId: students.libraryId,
        occupied: sql<number>`count(distinct ${students.seatNumber})::int`,
      }).from(students).where(and(eq(students.status, 'approved'), isNotNull(students.seatNumber))).groupBy(students.libraryId),
      db.select({
        libraryId: feePayments.libraryId,
        total: sql<string>`coalesce(sum(${feePayments.amount}), 0)::text`,
      }).from(feePayments).where(eq(feePayments.feeMonth, feeMonth)).groupBy(feePayments.libraryId),
      db.select({
        id: subscriptions.id, libraryId: subscriptions.libraryId, libraryName: libraries.name,
        plan: subscriptions.plan, amount: subscriptions.amount, startsOn: subscriptions.startsOn,
        endsOn: subscriptions.endsOn, paymentStatus: subscriptions.paymentStatus,
        createdAt: subscriptions.createdAt, recordedByName: users.name,
      }).from(subscriptions).innerJoin(libraries, eq(libraries.id, subscriptions.libraryId))
        .innerJoin(users, eq(users.id, subscriptions.recordedBy)).orderBy(desc(subscriptions.createdAt)),
      db.select({
        id: users.id, name: users.name, email: users.email, username: users.username, mobile: users.mobile,
        createdAt: users.createdAt,
      }).from(users).where(eq(users.id, locals.user.sub)).limit(1),
    ]);

    const [slideResult, alertResult, studentListResult] = await Promise.all([
      db.select({
        id: homepageSlideRequests.id, libraryId: homepageSlideRequests.libraryId,
        libraryName: libraries.name, title: homepageSlideRequests.title, body: homepageSlideRequests.body,
        imageUrl: homepageSlideRequests.imageUrl, ctaLabel: homepageSlideRequests.ctaLabel,
        ctaUrl: homepageSlideRequests.ctaUrl, status: homepageSlideRequests.status,
        isPublished: homepageSlideRequests.isPublished, requestedAt: homepageSlideRequests.requestedAt,
        reviewNote: homepageSlideRequests.reviewNote,
      }).from(homepageSlideRequests).innerJoin(libraries, eq(libraries.id, homepageSlideRequests.libraryId))
        .orderBy(desc(homepageSlideRequests.requestedAt))
        .then((rows) => ({ rows, available: true as const }))
        .catch((error) => {
          console.error('Homepage slide review list is unavailable:', error);
          return { rows: [], available: false as const };
        }),
      db.select({
        id: userAlerts.id, kind: userAlerts.kind, title: userAlerts.title, body: userAlerts.body,
        createdAt: userAlerts.createdAt, readAt: userAlerts.readAt, pushStatus: userAlerts.pushStatus,
      }).from(userAlerts).where(eq(userAlerts.recipientId, locals.user.sub))
        .orderBy(desc(userAlerts.createdAt)).limit(20)
        .then((rows) => ({ rows, available: true as const }))
        .catch((error) => {
          console.error('Platform alerts are unavailable:', error);
          return { rows: [], available: false as const };
        }),
      db.select({
        id: students.id, libraryId: students.libraryId, libraryName: libraries.name,
        name: users.name, mobile: users.mobile, email: users.email, accountActive: users.active,
        status: students.status, floorNumber: students.floorNumber, seatNumber: students.seatNumber,
        seatShift: students.seatShift, fee: students.fee, membershipValidTill: students.membershipValidTill,
        requestedAt: students.requestedAt, feePaymentId: feePayments.id,
      }).from(students).innerJoin(users, eq(users.id, students.userId))
        .innerJoin(libraries, eq(libraries.id, students.libraryId))
        .leftJoin(feePayments, and(eq(feePayments.studentId, students.id), eq(feePayments.feeMonth, feeMonth)))
        .where(studentConditions.length ? and(...studentConditions) : undefined)
        .orderBy(asc(libraries.name), asc(users.name)).limit(250)
        .then((rows) => ({ rows, available: true as const }))
        .catch((error) => {
          console.error('Platform student list is unavailable:', error);
          return { rows: [], available: false as const };
        }),
    ]);

    const statsByLibrary = new Map<string, { approved: number; pending: number; total: number }>();
    for (const row of studentStats) {
      const entry = statsByLibrary.get(row.libraryId) ?? { approved: 0, pending: 0, total: 0 };
      const value = Number(row.count) || 0;
      entry.total += value;
      if (row.status === 'approved') entry.approved += value;
      if (row.status === 'pending') entry.pending += value;
      statsByLibrary.set(row.libraryId, entry);
    }
    const occupiedByLibrary = new Map(occupiedRows.map((row) => [row.libraryId, Number(row.occupied) || 0]));
    const feeByLibrary = new Map(feeRows.map((row) => [row.libraryId, Number(row.total) || 0]));
    const latestSubscriptionByLibrary = new Map<string, (typeof subscriptionRows)[number]>();
    for (const row of subscriptionRows) {
      if (!latestSubscriptionByLibrary.has(row.libraryId)) latestSubscriptionByLibrary.set(row.libraryId, row);
    }

    const adminAccounts = admins.map(({ temporaryPasswordEncrypted, ...account }) => ({
      ...account,
      temporaryPassword: temporaryPasswordEncrypted ? decryptTemporaryPassword(temporaryPasswordEncrypted) : null,
    }));

    const statusRank: Record<string, number> = { pending: 0, approved: 1, suspended: 2, rejected: 3 };
    const libraryViews = libraryRows.map(({ adminTemporaryPasswordEncrypted, ...row }) => {
      const studentStat = statsByLibrary.get(row.id);
      return {
        ...row,
        adminTemporaryPassword: adminTemporaryPasswordEncrypted ? decryptTemporaryPassword(adminTemporaryPasswordEncrypted) : null,
        activeMembers: studentStat?.approved ?? 0,
        pendingStudents: studentStat?.pending ?? 0,
        totalStudents: studentStat?.total ?? 0,
        occupiedSeats: occupiedByLibrary.get(row.id) ?? 0,
        revenueThisMonth: feeByLibrary.get(row.id) ?? 0,
        subscription: latestSubscriptionByLibrary.get(row.id) ?? null,
      };
    }).sort((left, right) => (statusRank[left.status] ?? 9) - (statusRank[right.status] ?? 9) || left.name.localeCompare(right.name));

    const sortedSlides = [...slideResult.rows].sort((left, right) => {
      const pendingDifference = Number(right.status === 'pending') - Number(left.status === 'pending');
      if (pendingDifference !== 0) return pendingDifference;
      return new Date(right.requestedAt).getTime() - new Date(left.requestedAt).getTime();
    });

    let totalStudents = 0;
    let activeStudents = 0;
    let pendingStudents = 0;
    for (const row of studentStats) {
      const value = Number(row.count) || 0;
      totalStudents += value;
      if (row.status === 'approved') activeStudents += value;
      if (row.status === 'pending') pendingStudents += value;
    }

    const expiringSoon = libraryViews.filter((library) => library.expiryDate && library.expiryDate >= today && library.expiryDate <= soonDate).length;
    const expiredSubscriptions = libraryViews.filter((library) => library.expiryDate && library.expiryDate < today).length;
    const paidSubscriptionRevenue = subscriptionRows
      .filter((row) => row.paymentStatus === 'paid')
      .reduce((sum, row) => sum + (Number(row.amount) || 0), 0);

    return {
      user: locals.user,
      tab,
      serviceAvailable: true,
      today,
      soonDate,
      feeMonth,
      defaultSubscriptionAmount,
      libraryFilter,
      search,
      selectedSubscriptionLibrary,
      profile: profileRows[0] ?? fallbackProfile,
      admins: adminAccounts,
      platformAccounts,
      libraries: libraryViews,
      subscriptions: subscriptionRows,
      students: studentListResult.rows.map((row) => ({ ...row, feePaid: Boolean(row.feePaymentId) })),
      studentsAvailable: studentListResult.available,
      slideRequests: sortedSlides,
      slideRequestsAvailable: slideResult.available,
      alerts: alertResult.rows,
      alertsAvailable: alertResult.available,
      stats: {
        totalLibraries: libraryViews.length,
        approvedLibraries: libraryViews.filter((library) => library.status === 'approved').length,
        pendingLibraries: libraryViews.filter((library) => library.status === 'pending').length,
        suspendedLibraries: libraryViews.filter((library) => library.status === 'suspended').length,
        libraryAccounts: adminAccounts.length,
        activeLibraryAccounts: adminAccounts.filter((admin) => admin.active).length,
        totalStudents,
        activeStudents,
        pendingStudents,
        feeRevenueThisMonth: feeRows.reduce((sum, row) => sum + (Number(row.total) || 0), 0),
        paidSubscriptionRevenue,
        activeSubscriptions: libraryViews.filter((library) => library.subscriptionStatus === 'active').length,
        expiringSoon,
        expiredSubscriptions,
        pendingSlides: sortedSlides.filter((slide) => slide.status === 'pending').length,
        unreadAlerts: alertResult.rows.filter((alert) => !alert.readAt).length,
      },
    };
  } catch (error) {
    console.error('Platform console load failed:', error);
    return {
      user: locals.user,
      tab,
      serviceAvailable: false,
      today,
      soonDate,
      feeMonth,
      defaultSubscriptionAmount,
      libraryFilter,
      search,
      selectedSubscriptionLibrary,
      profile: fallbackProfile,
      admins: [],
      platformAccounts: [],
      libraries: [],
      subscriptions: [],
      students: [],
      studentsAvailable: false,
      slideRequests: [],
      slideRequestsAvailable: false,
      alerts: [],
      alertsAvailable: false,
      stats: {
        totalLibraries: 0, approvedLibraries: 0, pendingLibraries: 0, suspendedLibraries: 0,
        libraryAccounts: 0, activeLibraryAccounts: 0, totalStudents: 0, activeStudents: 0, pendingStudents: 0,
        feeRevenueThisMonth: 0, paidSubscriptionRevenue: 0, activeSubscriptions: 0, expiringSoon: 0,
        expiredSubscriptions: 0, pendingSlides: 0, unreadAlerts: 0,
      },
    };
  }
};

export const actions: Actions = {
  createLibrary: async ({ request, locals }) => {
    const deniedResult = denied(locals, 'libraries');
    if (deniedResult) return deniedResult;
    const form = await request.formData();
    const text = (key: string) => String(form.get(key) ?? '').trim();
    const parsed = createLibrarySchema.safeParse({
      libraryName: text('libraryName'),
      place: text('place'),
      seatCount: text('seatCount'),
      adminName: text('adminName'),
      adminEmail: text('adminEmail').toLowerCase(),
      adminMobile: text('adminMobile'),
      adminUsername: text('adminUsername').toLowerCase(),
      adminPassword: String(form.get('adminPassword') ?? ''),
      subscriptionPlan: text('subscriptionPlan'),
      subscriptionAmount: text('subscriptionAmount'),
      subscriptionMonths: text('subscriptionMonths'),
      paymentStatus: text('paymentStatus'),
    });
    if (!parsed.success) return actionFail('libraries', 400, firstIssue(parsed.error, 'Check the library details and try again.'));
    if (!parsed.data.adminEmail && !parsed.data.adminMobile && !parsed.data.adminUsername) {
      return actionFail('libraries', 400, 'Add an email, mobile number or username for the library contact.');
    }
    const adminEmail = parsed.data.adminEmail || null;
    const adminMobile = parsed.data.adminMobile ? normalizeIndianMobile(parsed.data.adminMobile) : null;
    const adminUsername = parsed.data.adminUsername || null;
    const mobileLocal = adminMobile ? adminMobile.slice(-10) : null;
    const adminId = randomUUID();
    const libraryId = randomUUID();
    const today = dateInIndia();
    const endsOn = addMonths(today, parsed.data.subscriptionMonths);
    const active = parsed.data.paymentStatus === 'paid' && endsOn >= today;
    const subscriptionStatus = active ? 'active' : parsed.data.paymentStatus === 'paid' ? 'expired' : 'pending';
    let adminHash: string;
    let temporaryPasswordEncrypted: string;
    try {
      adminHash = await passwordHash(parsed.data.adminPassword);
      temporaryPasswordEncrypted = encryptTemporaryPassword(parsed.data.adminPassword);
    } catch (error) {
      console.error('Library contact password preparation failed:', error);
      const message = error instanceof Error ? error.message : '';
      if (message.includes('CREDENTIAL_ENCRYPTION_KEY_BASE64') || message.includes('temporary-password encryption key') || message.includes('SESSION_JWT_SECRET')) {
        return actionFail('libraries', 503, 'Password encryption needs a valid 32-byte CREDENTIAL_ENCRYPTION_KEY_BASE64 or AADHAAR_ENCRYPTION_KEY_BASE64, or a 32-character SESSION_JWT_SECRET in the app environment.');
      }
      return actionFail('libraries', 503, 'The library could not be created right now. Please try again.');
    }
    try {
      await db.transaction(async (tx) => {
        if (adminEmail) {
          const existing = await tx.select({ id: users.id }).from(users)
            .where(sql`lower(${users.email}) = ${adminEmail}`).limit(1);
          if (existing.length) throw new ActionError(409, 'That email is already registered.');
        }
        if (adminUsername) {
          const existing = await tx.select({ id: users.id }).from(users)
            .where(sql`lower(${users.username}) = ${adminUsername}`).limit(1);
          if (existing.length) throw new ActionError(409, 'That username is already registered.');
        }
        if (mobileLocal) {
          const existing = await tx.select({ id: users.id }).from(users)
            .where(sql`right(regexp_replace(coalesce(${users.mobile}, ''), '[^0-9]', '', 'g'), 10) = ${mobileLocal}`).limit(1);
          if (existing.length) throw new ActionError(409, 'That mobile number is already registered.');
        }
        let publicCode = '';
        for (let attempt = 0; attempt < 5; attempt += 1) {
          const candidate = `KS-${randomBytes(3).toString('hex').toUpperCase()}`;
          const existing = await tx.select({ id: libraries.id }).from(libraries)
            .where(eq(libraries.publicCode, candidate)).limit(1);
          if (!existing.length) {
            publicCode = candidate;
            break;
          }
        }
        if (!publicCode) publicCode = `KS-${randomUUID().slice(0, 8).toUpperCase()}`;
        await tx.insert(users).values({
          id: adminId, role: 'library_admin', name: parsed.data.adminName,
          username: adminUsername, mobile: adminMobile, email: adminEmail,
          passwordHash: adminHash, temporaryPasswordEncrypted, active, passwordResetRequired: true,
        });
        await tx.insert(libraries).values({
          id: libraryId, adminId, name: parsed.data.libraryName, place: parsed.data.place,
          seatCount: parsed.data.seatCount, status: active ? 'approved' : 'pending',
          submittedAt: new Date(), reviewedAt: active ? new Date() : null, publicCode,
          subscriptionStatus, expiryDate: endsOn, floorCount: 1,
        });
        await tx.insert(libraryFloors).values({
          id: `${libraryId}:floor:1`, libraryId, floorNumber: 1, floorName: 'Ground floor',
          seatCount: parsed.data.seatCount,
        });
        await tx.insert(libraryFloorColumns).values({
          id: `${libraryId}:floor:1:column:1`, floorId: `${libraryId}:floor:1`, libraryId,
          columnNumber: 1, columnName: 'C1', seatCount: parsed.data.seatCount,
        });
        await tx.insert(subscriptions).values({
          id: randomUUID(), libraryId, plan: parsed.data.subscriptionPlan,
          amount: parsed.data.subscriptionAmount.toFixed(2), startsOn: today, endsOn,
          paymentStatus: parsed.data.paymentStatus, recordedBy: locals.user!.sub,
        });
      });
    } catch (cause) {
      if (cause instanceof ActionError) return actionFail('libraries', cause.status, cause.message);
      if (isUniqueViolation(cause)) return actionFail('libraries', 409, 'Email, mobile number or username is already registered.');
      const metadata = postgresErrorMetadata(cause);
      console.error('Library creation failed:', metadata, cause instanceof Error ? cause.message : 'Unknown database error');
      if (metadata.code === '42P01' || metadata.code === '42703') {
        return actionFail('libraries', 503, 'The PostgreSQL schema is behind this app version. Run the app database bootstrap/migrations, then retry creating the library.');
      }
      if (metadata.code.startsWith('08') || metadata.code === 'ECONNREFUSED' || metadata.code === '57P03') {
        return actionFail('libraries', 503, 'PostgreSQL is unavailable right now. Check DATABASE_URL and the database health check, then retry.');
      }
      if (metadata.code === '23503') {
        return actionFail('libraries', 409, 'A required platform account or library record is missing. Refresh the console, sign in again, and retry.');
      }
      return actionFail('libraries', 503, `The library could not be saved (database code ${metadata.code || 'unknown'}). Check the server log and retry.`);
    }
    const loginIdentifier = adminEmail || adminMobile || adminUsername;
    return {
      ...actionOk(
        'libraries',
        `${parsed.data.libraryName} created. The library contact (${loginIdentifier}) can sign in with the temporary password shown below and will choose a new password at first sign-in.${active ? ' The library is approved and active.' : ' The library stays pending until its subscription payment is confirmed.'}`,
      ),
      createdContact: {
        name: parsed.data.adminName,
        identifier: loginIdentifier,
        password: parsed.data.adminPassword,
      },
    };
  },

  recordSubscription: async ({ request, locals }) => {
    const deniedResult = denied(locals, 'subscriptions');
    if (deniedResult) return deniedResult;
    const form = await request.formData();
    const text = (key: string) => String(form.get(key) ?? '').trim();
    const parsed = subscriptionSchema.safeParse({
      libraryId: text('libraryId'), plan: text('plan'), amount: text('amount'),
      startsOn: text('startsOn'), months: text('months'), paymentStatus: text('paymentStatus'),
    });
    if (!parsed.success) return actionFail('subscriptions', 400, firstIssue(parsed.error, 'Check the subscription details.'));
    const endsOn = addMonths(parsed.data.startsOn, parsed.data.months);
    const today = dateInIndia();
    const active = parsed.data.paymentStatus === 'paid' && endsOn >= today;
    const subscriptionStatus = active ? 'active' : parsed.data.paymentStatus === 'paid' ? 'expired' : 'pending';
    try {
      const library = await db.query.libraries.findFirst({ where: eq(libraries.id, parsed.data.libraryId) });
      if (!library) return actionFail('subscriptions', 404, 'Library was not found.');
      await db.transaction(async (tx) => {
        await tx.insert(subscriptions).values({
          id: randomUUID(), libraryId: library.id, plan: parsed.data.plan,
          amount: parsed.data.amount.toFixed(2), startsOn: parsed.data.startsOn, endsOn,
          paymentStatus: parsed.data.paymentStatus, recordedBy: locals.user!.sub,
        });
        const updates: { subscriptionStatus: string; expiryDate: string; status?: string } = {
          subscriptionStatus, expiryDate: endsOn,
        };
        if (active) updates.status = 'approved';
        await tx.update(libraries).set(updates).where(eq(libraries.id, library.id));
        if (active) await tx.update(users).set({ active: true }).where(eq(users.id, library.adminId));
      });
    } catch (cause) {
      console.error('Subscription recording failed:', cause);
      return actionFail('subscriptions', 503, 'The subscription could not be recorded right now. Please try again.');
    }
    if (active) return actionOk('subscriptions', `Subscription recorded. The library is active through ${endsOn}.`);
    if (parsed.data.paymentStatus === 'paid') return actionOk('subscriptions', `Subscription recorded as expired because it ended on ${endsOn}.`);
    return actionOk('subscriptions', `Subscription recorded as pending through ${endsOn}. Activate it after payment is confirmed.`);
  },

  setLibraryStatus: async ({ request, locals }) => {
    const deniedResult = denied(locals, 'libraries');
    if (deniedResult) return deniedResult;
    const form = await request.formData();
    const parsed = libraryStatusSchema.safeParse({
      libraryId: String(form.get('libraryId') ?? '').trim(),
      status: String(form.get('status') ?? '').trim(),
    });
    if (!parsed.success) return actionFail('libraries', 400, 'Choose a valid library status.');
    try {
      const library = await db.query.libraries.findFirst({ where: eq(libraries.id, parsed.data.libraryId) });
      if (!library) return actionFail('libraries', 404, 'Library was not found.');
      if (library.status === 'deleted') return actionFail('libraries', 409, 'This library is archived as deleted and cannot be reactivated.');
      const nextStatus = parsed.data.status;
      await db.transaction(async (tx) => {
        await tx.update(libraries).set({
          status: nextStatus,
          ...(nextStatus === 'approved' && !library.reviewedAt ? { reviewedAt: new Date() } : {}),
        }).where(eq(libraries.id, library.id));
        if (nextStatus === 'approved') {
          await tx.update(users).set({ active: true }).where(eq(users.id, library.adminId));
        } else {
          await tx.update(users).set({
            active: false, sessionVersion: sql`${users.sessionVersion} + 1`,
          }).where(eq(users.id, library.adminId));
        }
      });
    } catch (cause) {
      console.error('Library status update failed:', cause);
      return actionFail('libraries', 503, 'The library status could not be updated right now. Please try again.');
    }
    const messages: Record<string, string> = {
      approved: 'Library approved and its contact account is active.',
      suspended: 'Library suspended and its contact account is disabled.',
      rejected: 'Library request rejected.',
    };
    return actionOk('libraries', messages[parsed.data.status] ?? 'Library status updated.');
  },

  deleteLibrary: async ({ request, locals }) => {
    const deniedResult = denied(locals, 'libraries');
    if (deniedResult) return deniedResult;
    const form = await request.formData();
    const parsed = z.object({ libraryId: z.string().trim().min(1).max(100) }).safeParse({
      libraryId: String(form.get('libraryId') ?? ''),
    });
    if (!parsed.success) return actionFail('libraries', 400, 'Choose a valid library.');
    try {
      const library = await db.query.libraries.findFirst({ where: eq(libraries.id, parsed.data.libraryId) });
      if (!library) return actionFail('libraries', 404, 'Library was not found.');
      if (library.status === 'deleted') return actionFail('libraries', 409, 'This library is already deleted.');
      const studentAccounts = await db.select({ userId: students.userId }).from(students)
        .where(eq(students.libraryId, library.id));
      const accountIds = [...new Set([library.adminId, ...studentAccounts.map((student) => student.userId)])];
      await db.transaction(async (tx) => {
        await tx.update(libraries).set({ status: 'deleted', reviewedAt: new Date() }).where(eq(libraries.id, library.id));
        if (accountIds.length) {
          await tx.update(users).set({ active: false, sessionVersion: sql`${users.sessionVersion} + 1` })
            .where(inArray(users.id, accountIds));
        }
      });
    } catch (cause) {
      console.error('Library deletion failed:', cause);
      return actionFail('libraries', 503, 'The library could not be removed right now. Please try again.');
    }
    return actionOk('libraries', 'Library removed from active use. Student, fee and subscription history has been retained.');
  },

  updateLibrarySeats: async ({ request, locals }) => {
    const deniedResult = denied(locals, 'libraries');
    if (deniedResult) return deniedResult;
    const form = await request.formData();
    const parsed = seatCountSchema.safeParse({
      libraryId: String(form.get('libraryId') ?? '').trim(),
      seatCount: String(form.get('seatCount') ?? '').trim(),
    });
    if (!parsed.success) return actionFail('libraries', 400, firstIssue(parsed.error, 'Enter a valid seat capacity.'));
    try {
      const library = await db.query.libraries.findFirst({ where: eq(libraries.id, parsed.data.libraryId) });
      if (!library) return actionFail('libraries', 404, 'Library was not found.');
      const floors = await db.select().from(libraryFloors).where(eq(libraryFloors.libraryId, library.id));
      if (library.floorCount > 1 || floors.length > 1) {
        return actionFail('libraries', 409, 'This library has multiple floors. Its team can update seat capacity in the floor layout.');
      }
      const columns = await db.select().from(libraryFloorColumns).where(eq(libraryFloorColumns.libraryId, library.id));
      const numberedColumns = columns.filter((column) => column.columnNumber > 0);
      const commonSeats = columns.filter((column) => column.columnNumber === 0).reduce((sum, column) => sum + column.seatCount, 0);
      if (numberedColumns.length > 1) return actionFail('libraries', 409, 'This library uses multiple seat columns. Its team can update capacity in the floor layout.');
      if (parsed.data.seatCount <= commonSeats) return actionFail('libraries', 400, `Total capacity must be greater than its ${commonSeats} common seats.`);
      const numberedSeatCount = parsed.data.seatCount - commonSeats;
      const [assigned] = await db.select({ seatNumber: students.seatNumber }).from(students)
        .where(and(eq(students.libraryId, library.id), eq(students.status, 'approved'), isNotNull(students.seatNumber)))
        .orderBy(desc(students.seatNumber)).limit(1);
      const maxAssigned = assigned?.seatNumber ?? 0;
      if (numberedSeatCount < maxAssigned) {
        return actionFail('libraries', 400, `Seat capacity cannot be lower than assigned seat ${maxAssigned}.`);
      }
      await db.transaction(async (tx) => {
        await tx.update(libraries).set({ seatCount: parsed.data.seatCount }).where(eq(libraries.id, library.id));
        await tx.insert(libraryFloors).values({
          id: `${library.id}:floor:1`, libraryId: library.id, floorNumber: 1,
          floorName: 'Ground floor', seatCount: numberedSeatCount,
        }).onConflictDoUpdate({
          target: [libraryFloors.libraryId, libraryFloors.floorNumber],
          set: { seatCount: numberedSeatCount },
        });
        if (numberedColumns[0]) {
          await tx.update(libraryFloorColumns).set({ seatCount: numberedSeatCount }).where(eq(libraryFloorColumns.id, numberedColumns[0].id));
        } else {
          await tx.insert(libraryFloorColumns).values({
            id: `${library.id}:floor:1:column:1`, floorId: `${library.id}:floor:1`, libraryId: library.id,
            columnNumber: 1, columnName: 'C1', seatCount: numberedSeatCount,
          });
        }
      });
    } catch (cause) {
      console.error('Library seat capacity update failed:', cause);
      return actionFail('libraries', 503, 'Seat capacity could not be updated right now. Please try again.');
    }
    return actionOk('libraries', `Seat capacity updated to ${parsed.data.seatCount}.`);
  },

  setAccountActive: async ({ request, locals }) => {
    const deniedResult = denied(locals, 'accounts');
    if (deniedResult) return deniedResult;
    const form = await request.formData();
    const parsed = accountStatusSchema.safeParse({
      accountId: String(form.get('accountId') ?? '').trim(),
      active: String(form.get('active') ?? '').trim(),
    });
    if (!parsed.success) return actionFail('accounts', 400, 'Choose a valid account state.');
    try {
      const account = await db.query.users.findFirst({
        where: and(eq(users.id, parsed.data.accountId), eq(users.role, 'library_admin')),
      });
      if (!account) return actionFail('accounts', 404, 'Library contact account was not found.');
      const nextActive = parsed.data.active === 'true';
      if (nextActive) {
        const library = await db.query.libraries.findFirst({ where: eq(libraries.adminId, account.id) });
        if (library?.status === 'deleted') return actionFail('accounts', 409, 'This library is deleted. Create a new library instead of re-enabling this contact.');
      }
      await db.update(users).set({
        active: nextActive,
        ...(nextActive ? {} : { sessionVersion: sql`${users.sessionVersion} + 1` }),
      }).where(eq(users.id, account.id));
    } catch (cause) {
      console.error('Library contact account state update failed:', cause);
      return actionFail('accounts', 503, 'The account state could not be updated right now. Please try again.');
    }
    return actionOk('accounts', parsed.data.active === 'true' ? 'Library contact account enabled.' : 'Library contact account disabled and signed out.');
  },

  updateStudentFee: async ({ request, locals }) => {
    const deniedResult = denied(locals, 'students');
    if (deniedResult) return deniedResult;
    const form = await request.formData();
    const parsed = studentFeeSchema.safeParse({
      libraryId: String(form.get('libraryId') ?? '').trim(),
      studentId: String(form.get('studentId') ?? '').trim(),
      monthlyFee: String(form.get('monthlyFee') ?? '').trim(),
    });
    if (!parsed.success) return actionFail('students', 400, firstIssue(parsed.error, 'Enter a valid monthly fee.'));
    try {
      const updated = await db.update(students).set({ fee: parsed.data.monthlyFee.toFixed(2) })
        .where(and(eq(students.id, parsed.data.studentId), eq(students.libraryId, parsed.data.libraryId)))
        .returning({ id: students.id });
      if (!updated.length) return actionFail('students', 404, 'Student was not found in that library.');
    } catch (cause) {
      console.error('Student monthly fee update failed:', cause);
      return actionFail('students', 503, 'Monthly fee could not be updated right now. Please try again.');
    }
    return actionOk('students', 'Student monthly fee updated.');
  },

  markAlertRead: async ({ request, locals }) => {
    const deniedResult = denied(locals, 'overview');
    if (deniedResult) return deniedResult;
    const form = await request.formData();
    const parsed = alertSchema.safeParse({ alertId: String(form.get('alertId') ?? '').trim() });
    if (!parsed.success) return actionFail('overview', 400, 'Alert was not found.');
    try {
      const updated = await db.update(userAlerts).set({ readAt: new Date() })
        .where(and(eq(userAlerts.id, parsed.data.alertId), eq(userAlerts.recipientId, locals.user!.sub)))
        .returning({ id: userAlerts.id });
      if (!updated.length) return actionFail('overview', 404, 'Alert was not found.');
    } catch (cause) {
      console.error('Platform alert update failed:', cause);
      return actionFail('overview', 503, 'The alert could not be updated right now. Please try again.');
    }
    return actionOk('overview', 'Alert marked as read.');
  },

  approveSlide: async ({ request, locals }) => {
    const deniedResult = denied(locals, 'slides');
    if (deniedResult) return deniedResult;
    const id = parseSlideId(await request.formData());
    if (!id) return actionFail('slides', 400, 'Slide request ID is required.');
    try {
      const [updated] = await db.update(homepageSlideRequests).set({
        status: 'approved', reviewedAt: new Date(), reviewedBy: locals.user!.sub, reviewNote: null,
      }).where(and(eq(homepageSlideRequests.id, id), eq(homepageSlideRequests.status, 'pending')))
        .returning({ id: homepageSlideRequests.id });
      if (!updated) return actionFail('slides', 409, 'This request is no longer pending.');
    } catch (error) {
      console.error('Slide approval failed:', error);
      return actionFail('slides', 503, 'Slide review is temporarily unavailable. Please try again.');
    }
    return actionOk('slides', 'Request approved. Publish it when it is ready for the homepage.');
  },

  rejectSlide: async ({ request, locals }) => {
    const deniedResult = denied(locals, 'slides');
    if (deniedResult) return deniedResult;
    const form = await request.formData();
    const id = parseSlideId(form);
    const reviewNote = String(form.get('reviewNote') || '').trim().slice(0, 240);
    if (!id) return actionFail('slides', 400, 'Slide request ID is required.');
    try {
      const [updated] = await db.update(homepageSlideRequests).set({
        status: 'rejected', isPublished: false, reviewedAt: new Date(),
        reviewedBy: locals.user!.sub, reviewNote: reviewNote || 'Not approved during review.',
      }).where(and(eq(homepageSlideRequests.id, id), eq(homepageSlideRequests.status, 'pending')))
        .returning({ id: homepageSlideRequests.id });
      if (!updated) return actionFail('slides', 409, 'This request is no longer pending.');
    } catch (error) {
      console.error('Slide rejection failed:', error);
      return actionFail('slides', 503, 'Slide review is temporarily unavailable. Please try again.');
    }
    return actionOk('slides', 'Slide request rejected.');
  },

  publishSlide: async ({ request, locals }) => {
    const deniedResult = denied(locals, 'slides');
    if (deniedResult) return deniedResult;
    const id = parseSlideId(await request.formData());
    if (!id) return actionFail('slides', 400, 'Slide request ID is required.');
    try {
      const [updated] = await db.update(homepageSlideRequests).set({ isPublished: true })
        .where(and(eq(homepageSlideRequests.id, id), eq(homepageSlideRequests.status, 'approved')))
        .returning({ id: homepageSlideRequests.id });
      if (!updated) return actionFail('slides', 409, 'Approve this request before publishing it.');
    } catch (error) {
      console.error('Slide publishing failed:', error);
      return actionFail('slides', 503, 'Slide review is temporarily unavailable. Please try again.');
    }
    return actionOk('slides', 'Slide published on the homepage.');
  },

  unpublishSlide: async ({ request, locals }) => {
    const deniedResult = denied(locals, 'slides');
    if (deniedResult) return deniedResult;
    const id = parseSlideId(await request.formData());
    if (!id) return actionFail('slides', 400, 'Slide request ID is required.');
    try {
      const [updated] = await db.update(homepageSlideRequests).set({ isPublished: false })
        .where(and(eq(homepageSlideRequests.id, id), eq(homepageSlideRequests.status, 'approved')))
        .returning({ id: homepageSlideRequests.id });
      if (!updated) return actionFail('slides', 404, 'Slide is not published or could not be found.');
    } catch (error) {
      console.error('Slide unpublishing failed:', error);
      return actionFail('slides', 503, 'Slide review is temporarily unavailable. Please try again.');
    }
    return actionOk('slides', 'Slide removed from the homepage.');
  },
};
