import { and, desc, eq, gte, isNull, or } from 'drizzle-orm';
import { env } from '$env/dynamic/private';
import { db } from '$lib/server/db/client';
import {
  attendance, feePayments, libraries, libraryDocuments, notices, students, studentDocuments, users,
} from '$lib/server/db/schema';
import { addMonths, dateInIndia } from '$lib/format';

export function monthlyLibraryFee(value?: string | number | null): number {
  if (value !== undefined && value !== null) {
    const amount = Number(value);
    if (Number.isFinite(amount) && amount > 0) return amount;
  }
  const configured = Number(env.LIBRARY_MONTHLY_FEE_INR || 499);
  return Number.isFinite(configured) && configured > 0 ? configured : 499;
}

export async function getStudentContext(userId: string) {
  const [row] = await db.select({
    userId: users.id,
    userName: users.name,
    userMobile: users.mobile,
    userEmail: users.email,
    studentId: students.id,
    libraryId: students.libraryId,
    status: students.status,
    seatNumber: students.seatNumber,
    floorNumber: students.floorNumber,
    seatShift: students.seatShift,
    fee: students.fee,
    dateOfBirth: students.dateOfBirth,
    gender: students.gender,
    address: students.address,
    guardianName: students.guardianName,
    guardianRelation: students.guardianRelation,
    parentMobile: students.parentMobile,
    emergencyMobile: students.emergencyMobile,
    whatsappOptIn: students.whatsappOptIn,
    membershipCode: students.membershipCode,
    membershipValidTill: students.membershipValidTill,
    requestedAt: students.requestedAt,
    aadhaarLast4: students.aadhaarLast4,
    libraryName: libraries.name,
    libraryPlace: libraries.place,
    libraryAdminId: libraries.adminId,
  })
    .from(students)
    .innerJoin(users, eq(users.id, students.userId))
    .innerJoin(libraries, eq(libraries.id, students.libraryId))
    .where(eq(students.userId, userId))
    .orderBy(desc(students.requestedAt))
    .limit(1);
  if (!row) return null;

  const [photo] = await db.select({ id: studentDocuments.id, mimeType: studentDocuments.mimeType })
    .from(studentDocuments)
    .where(and(eq(studentDocuments.studentId, row.studentId), eq(studentDocuments.kind, 'photo')))
    .orderBy(desc(studentDocuments.createdAt))
    .limit(1);

  return {
    user: { id: row.userId, name: row.userName, mobile: row.userMobile, email: row.userEmail },
    student: {
      id: row.studentId, libraryId: row.libraryId, status: row.status, seatNumber: row.seatNumber,
      floorNumber: row.floorNumber, seatShift: row.seatShift, fee: row.fee, dateOfBirth: row.dateOfBirth,
      gender: row.gender, address: row.address, guardianName: row.guardianName, guardianRelation: row.guardianRelation,
      parentMobile: row.parentMobile, emergencyMobile: row.emergencyMobile, whatsappOptIn: row.whatsappOptIn,
      membershipCode: row.membershipCode, membershipValidTill: row.membershipValidTill,
      requestedAt: row.requestedAt, aadhaarLast4: row.aadhaarLast4,
    },
    library: { id: row.libraryId, name: row.libraryName, place: row.libraryPlace, adminId: row.libraryAdminId },
    photo: photo ?? null,
  };
}

export type StudentContext = NonNullable<Awaited<ReturnType<typeof getStudentContext>>>;
export type FeePaymentView = {
  id: string; amount: string; feeMonth: string; paidOn: string; note: string;
  transactionId: string; validTill: string; paymentMethod: string;
};

export function publicTransactionId(payment: { id: string; transactionId: string | null }): string {
  if (payment.transactionId) return payment.transactionId;
  const digits = payment.id.replace(/\D/g, '').padStart(8, '0').slice(-8);
  return `KS${digits}`;
}

export async function getStudentFeeSummary(student: { id: string; fee: string; membershipValidTill: string | null }) {
  const rows = await db.select({
    id: feePayments.id, amount: feePayments.amount, feeMonth: feePayments.feeMonth, paidOn: feePayments.paidOn,
    note: feePayments.note, transactionId: feePayments.transactionId, validTill: feePayments.validTill,
    paymentMethod: feePayments.paymentMethod, createdAt: feePayments.createdAt,
  }).from(feePayments).where(eq(feePayments.studentId, student.id))
    .orderBy(desc(feePayments.paidOn), desc(feePayments.createdAt));

  const payments: FeePaymentView[] = rows.map((row) => ({
    id: row.id, amount: row.amount, feeMonth: row.feeMonth, paidOn: row.paidOn, note: row.note,
    transactionId: publicTransactionId(row), validTill: row.validTill || addMonths(row.paidOn, 1),
    paymentMethod: row.paymentMethod,
  }));
  const latestPayment = payments[0] ?? null;
  const validTill = student.membershipValidTill || latestPayment?.validTill || null;
  const paid = Boolean(validTill && validTill >= dateInIndia());
  return { monthlyFee: monthlyLibraryFee(student.fee), paid, validTill, latestPayment, payments };
}

export async function getAttendancePercent(studentId: string): Promise<number> {
  const since = new Date(Date.now() - 29 * 24 * 60 * 60 * 1000);
  const rows = await db.select({ checkInAt: attendance.checkInAt })
    .from(attendance)
    .where(and(eq(attendance.studentId, studentId), gte(attendance.checkInAt, since)));
  const days = new Set(rows.map((row) => dateInIndia(row.checkInAt))).size;
  return Math.min(100, Math.round((days / 30) * 100));
}

export async function getAttendanceStreak(studentId: string): Promise<number> {
  const rows = await db.select({ checkInAt: attendance.checkInAt })
    .from(attendance)
    .where(eq(attendance.studentId, studentId));
  const attendedDays = new Set(rows.map((row) => dateInIndia(row.checkInAt)));
  const cursor = new Date(`${dateInIndia()}T12:00:00.000Z`);
  if (!attendedDays.has(cursor.toISOString().slice(0, 10))) cursor.setUTCDate(cursor.getUTCDate() - 1);

  let streak = 0;
  while (attendedDays.has(cursor.toISOString().slice(0, 10))) {
    streak += 1;
    cursor.setUTCDate(cursor.getUTCDate() - 1);
  }
  return streak;
}

export type LibraryDocumentView = {
  id: string; title: string; category: string; originalName: string; mimeType: string; sizeBytes: number; createdAt: string;
};

export async function listLibraryDocuments(libraryId: string, limit?: number): Promise<LibraryDocumentView[]> {
  const query = db.select({
    id: libraryDocuments.id, title: libraryDocuments.title, category: libraryDocuments.category,
    originalName: libraryDocuments.originalName, mimeType: libraryDocuments.mimeType,
    sizeBytes: libraryDocuments.sizeBytes, createdAt: libraryDocuments.createdAt,
  }).from(libraryDocuments).where(eq(libraryDocuments.libraryId, libraryId))
    .orderBy(desc(libraryDocuments.createdAt));
  const rows = limit && limit > 0 ? await query.limit(limit) : await query;
  return rows.map((row) => ({ ...row, createdAt: row.createdAt.toISOString() }));
}

export async function getStudentNotices(studentId: string, libraryId: string) {
  const rows = await db.select({
    id: notices.id, title: notices.title, message: notices.message, createdAt: notices.createdAt,
  }).from(notices)
    .where(and(eq(notices.libraryId, libraryId), or(isNull(notices.studentId), eq(notices.studentId, studentId))))
    .orderBy(desc(notices.createdAt))
    .limit(12);
  return rows.map((row) => ({ ...row, createdAt: row.createdAt.toISOString() }));
}

export async function getStudentDashboard(userId: string) {
  const context = await getStudentContext(userId);
  if (!context) return null;
  const [fee, attendancePercent, attendanceStreak, documents, noticesList] = await Promise.all([
    getStudentFeeSummary(context.student),
    getAttendancePercent(context.student.id),
    getAttendanceStreak(context.student.id),
    listLibraryDocuments(context.library.id),
    getStudentNotices(context.student.id, context.library.id),
  ]);
  return { ...context, fee, attendancePercent, attendanceStreak, documents, notices: noticesList };
}
