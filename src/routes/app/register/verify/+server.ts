import { randomUUID } from 'node:crypto';
import { and, desc, eq } from 'drizzle-orm';
import { error, json } from '@sveltejs/kit';
import { z } from 'zod';
import { env } from '$env/dynamic/private';
import { db } from '$lib/server/db/client';
import {
  feePayments, libraries, studentFeeOrders, students, users,
} from '$lib/server/db/schema';
import { razorpayClient, verifyRazorpaySignature } from '$lib/server/payments';
import { setSessionCookie } from '$lib/server/auth/login';
import { signSession } from '$lib/server/auth/session';
import { addMonths, dateInIndia, feeMonthInIndia } from '$lib/format';
import { generateTransactionId } from '$lib/server/uploads';
import type { RequestHandler } from './$types';

const verification = z.object({
  razorpay_order_id: z.string().trim().min(6).max(128),
  razorpay_payment_id: z.string().trim().min(6).max(128),
  razorpay_signature: z.string().trim().regex(/^[\da-f]{64}$/i),
});

async function signInStudent(studentId: string, cookies: Parameters<RequestHandler>[0]['cookies']) {
  const row = await db.select({
    id: users.id, role: users.role, name: users.name, active: users.active,
    sessionVersion: users.sessionVersion, passwordResetRequired: users.passwordResetRequired,
  }).from(users).innerJoin(students, eq(students.userId, users.id))
    .where(eq(students.id, studentId)).limit(1);
  const account = row[0];
  if (!account || !account.active || account.role !== 'student') throw new Error('Student account is not active.');
  const token = await signSession({
    sub: account.id,
    role: 'student',
    name: account.name,
    sessionVersion: account.sessionVersion,
    mustChangePassword: account.passwordResetRequired,
  });
  setSessionCookie(cookies, token);
  return account;
}

export const POST: RequestHandler = async ({ request, cookies }) => {
  if (!env.RAZORPAY_KEY_ID || !env.RAZORPAY_KEY_SECRET) error(503, 'Online payment is not configured.');
  const parsed = verification.safeParse(await request.json().catch(() => null));
  if (!parsed.success) error(400, 'Payment verification details are invalid.');

  let order;
  try {
    order = await db.query.studentFeeOrders.findFirst({ where: eq(studentFeeOrders.gatewayOrderId, parsed.data.razorpay_order_id) });
  } catch (cause) {
    console.error('Student fee order lookup failed:', cause);
    error(503, 'Payment verification is temporarily unavailable. Please try again.');
  }
  if (!order) error(404, 'Fee order was not found.');
  if (!verifyRazorpaySignature(parsed.data.razorpay_order_id, parsed.data.razorpay_payment_id, parsed.data.razorpay_signature)) {
    error(400, 'Payment signature did not verify.');
  }

  if (order.status === 'paid') {
    if (order.gatewayPaymentId !== parsed.data.razorpay_payment_id) error(409, 'This fee order has already been paid.');
    try {
      await signInStudent(order.studentId, cookies);
    } catch (cause) {
      console.error('Student session could not be created after payment retry:', cause);
      error(503, 'Payment is recorded, but sign-in failed. Please sign in from the login screen.');
    }
    return json({ ok: true, redirect: '/app/registration-complete' });
  }

  const expectedAmount = Math.round(Number(order.amount) * 100);
  let payment;
  try {
    payment = await razorpayClient().payments.fetch(parsed.data.razorpay_payment_id);
    if (payment.order_id !== order.gatewayOrderId) error(409, 'Payment does not match this fee order.');
    if (payment.amount !== expectedAmount || payment.currency !== 'INR') error(409, 'Payment amount does not match the fee order.');
    if (payment.status === 'authorized') {
      payment = await razorpayClient().payments.capture(parsed.data.razorpay_payment_id, expectedAmount, 'INR');
    }
  } catch (cause) {
    if (cause && typeof cause === 'object' && 'status' in cause && Number((cause as { status?: unknown }).status) < 500) throw cause;
    console.error('Razorpay payment verification failed:', cause);
    error(503, 'Payment service is temporarily unavailable. Please try again.');
  }
  if (payment.status !== 'captured') error(409, 'Razorpay has not captured this payment yet.');

  let student;
  let library;
  try {
    [student, library] = await Promise.all([
      db.query.students.findFirst({ where: eq(students.id, order.studentId) }),
      db.query.libraries.findFirst({ where: eq(libraries.id, order.libraryId) }),
    ]);
  } catch (cause) {
    console.error('Fee payment student lookup failed:', cause);
    error(503, 'Payment verification is temporarily unavailable. Please try again.');
  }
  if (!student || !library) error(404, 'Student or library account was not found.');

  const paidOn = dateInIndia();
  const validTill = addMonths(paidOn, 1);
  const feeMonth = feeMonthInIndia();
  const transactionId = order.transactionId || generateTransactionId();

  try {
    await db.transaction(async (tx) => {
      const updated = await tx.update(studentFeeOrders).set({
        status: 'paid', gatewayPaymentId: payment.id, transactionId, validTill, paidAt: new Date(),
      }).where(and(eq(studentFeeOrders.id, order.id), eq(studentFeeOrders.status, 'created')))
        .returning({ id: studentFeeOrders.id });
      if (!updated.length) throw new Error('Fee order was already processed.');

      const existingPayment = await tx.query.feePayments.findFirst({
        where: and(eq(feePayments.studentId, student.id), eq(feePayments.feeMonth, feeMonth)),
      });
      if (existingPayment) {
        await tx.update(feePayments).set({
          amount: order.amount, paidOn, note: 'Registration fee payment', transactionId,
          gatewayPaymentId: payment.id, validTill, paymentMethod: 'razorpay',
        }).where(eq(feePayments.id, existingPayment.id));
      } else {
        await tx.insert(feePayments).values({
          id: randomUUID(), studentId: student.id, libraryId: library.id, amount: order.amount,
          feeMonth, paidOn, note: 'Registration fee payment', recordedBy: library.adminId,
          transactionId, gatewayPaymentId: payment.id, validTill, paymentMethod: 'razorpay',
        });
      }
      await tx.update(students).set({
        status: 'approved', membershipValidTill: validTill, fee: order.amount,
      }).where(eq(students.id, student.id));
      await tx.update(users).set({ active: true }).where(eq(users.id, student.userId));
    });
  } catch (cause) {
    console.error('Fee payment recording failed:', cause);
    const current = await db.query.studentFeeOrders.findFirst({ where: eq(studentFeeOrders.id, order.id) }).catch(() => undefined);
    if (current?.status === 'paid' && current.gatewayPaymentId === parsed.data.razorpay_payment_id) {
      try {
        await signInStudent(student.id, cookies);
      } catch (sessionError) {
        console.error('Student session could not be created:', sessionError);
        error(503, 'Payment is recorded, but sign-in failed. Please sign in from the login screen.');
      }
      return json({ ok: true, redirect: '/app/registration-complete' });
    }
    error(503, 'Payment could not be recorded right now. Please try again.');
  }

  try {
    await signInStudent(student.id, cookies);
  } catch (cause) {
    console.error('Student session could not be created after payment:', cause);
    error(503, 'Payment is recorded, but sign-in failed. Please sign in from the login screen.');
  }
  return json({ ok: true, redirect: '/app/registration-complete' });
};
