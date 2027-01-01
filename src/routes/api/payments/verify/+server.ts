import { and, eq } from 'drizzle-orm';
import { error, json } from '@sveltejs/kit';
import { z } from 'zod';
import { env } from '$env/dynamic/private';
import { db } from '$lib/server/db/client';
import { libraries, librarySubscriptionOrders, subscriptions } from '$lib/server/db/schema';
import { razorpayClient, verifyRazorpaySignature } from '$lib/server/payments';
import type { RequestHandler } from './$types';

const verification = z.object({ applicationId: z.string().trim().min(1).max(128), razorpay_order_id: z.string().min(10), razorpay_payment_id: z.string().min(10), razorpay_signature: z.string().regex(/^[\da-f]{64}$/i) });
const addMonth = (date: Date) => {
  const next = new Date(date);
  const day = next.getUTCDate();
  next.setUTCDate(1);
  next.setUTCMonth(next.getUTCMonth() + 1);
  const lastDay = new Date(Date.UTC(next.getUTCFullYear(), next.getUTCMonth() + 1, 0)).getUTCDate();
  next.setUTCDate(Math.min(day, lastDay));
  return next.toISOString().slice(0, 10);
};

export const POST: RequestHandler = async ({ request, locals }) => {
  if (!locals.user || locals.user.mustChangePassword || locals.user.role !== 'library_admin') error(403, 'Library access is required.');
  const input = verification.safeParse(await request.json().catch(() => null));
  if (!input.success) error(400, 'Payment verification details are invalid.');
  if (!env.RAZORPAY_KEY_SECRET) error(503, 'Payment service is not configured.');
  let order;
  let owner;
  try {
    order = await db.query.librarySubscriptionOrders.findFirst({ where: and(eq(librarySubscriptionOrders.id, input.data.razorpay_order_id), eq(librarySubscriptionOrders.libraryId, input.data.applicationId)) });
    if (order) owner = await db.query.libraries.findFirst({ where: and(eq(libraries.id, order.libraryId), eq(libraries.adminId, locals.user.sub)) });
  } catch (cause) {
    console.error('Payment verification lookup failed:', cause);
    error(503, 'Payment verification is temporarily unavailable. Please try again.');
  }
  if (!order || order.libraryId !== input.data.applicationId) error(404, 'Subscription order was not found.');
  if (!owner) error(403, 'You cannot confirm payment for this library.');
  if (!verifyRazorpaySignature(input.data.razorpay_order_id, input.data.razorpay_payment_id, input.data.razorpay_signature)) error(400, 'Payment signature did not verify.');
  if (order.status === 'paid') {
    if (order.paymentId !== input.data.razorpay_payment_id) error(409, 'This subscription order has already been paid.');
    const library = await db.query.libraries.findFirst({ where: eq(libraries.id, order.libraryId) }).catch(() => undefined);
    return json({ status: 'paid', libraryId: order.libraryId, expiryDate: library?.expiryDate ?? null });
  }
  const expectedAmount = Math.round(Number(order.amount) * 100);
  let payment = await razorpayClient().payments.fetch(input.data.razorpay_payment_id).catch((cause) => {
    console.error('Razorpay payment fetch failed:', cause);
    error(503, 'Payment service is temporarily unavailable. Please try again.');
  });
  if (payment.order_id !== order.id || payment.amount !== expectedAmount || payment.currency !== 'INR') error(409, 'Payment does not match the subscription order.');
  if (payment.status === 'authorized') {
    payment = await razorpayClient().payments.capture(input.data.razorpay_payment_id, expectedAmount, 'INR').catch((cause) => {
      console.error('Razorpay payment capture failed:', cause);
      error(503, 'Payment service is temporarily unavailable. Please try again.');
    });
  }
  if (payment.status !== 'captured') error(409, 'Razorpay has not captured this payment yet.');
  const today = new Date().toISOString().slice(0, 10);
  const expiryDate = addMonth(new Date(`${today}T12:00:00.000Z`));
  try {
    await db.transaction(async (tx) => {
      const updated = await tx.update(librarySubscriptionOrders).set({ status: 'paid', paymentId: payment.id, paidAt: new Date() }).where(and(eq(librarySubscriptionOrders.id, order.id), eq(librarySubscriptionOrders.status, 'created'))).returning({ id: librarySubscriptionOrders.id });
      if (!updated.length) throw new Error('Payment order was already processed.');
      const library = await tx.query.libraries.findFirst({ where: eq(libraries.id, order.libraryId) });
      if (!library) throw new Error('Library account was not found.');
      await tx.insert(subscriptions).values({ id: crypto.randomUUID(), libraryId: order.libraryId, plan: 'Basic', amount: order.amount, startsOn: today, endsOn: expiryDate, paymentStatus: 'paid', recordedBy: library.adminId });
      await tx.update(libraries).set({ subscriptionStatus: 'active', expiryDate }).where(eq(libraries.id, order.libraryId));
    });
  } catch (cause) {
    console.error('Subscription payment recording failed:', cause);
    const current = await db.query.librarySubscriptionOrders.findFirst({ where: eq(librarySubscriptionOrders.id, order.id) }).catch(() => undefined);
    if (current?.status === 'paid' && current.paymentId === input.data.razorpay_payment_id) {
      const library = await db.query.libraries.findFirst({ where: eq(libraries.id, order.libraryId) }).catch(() => undefined);
      return json({ status: 'paid', libraryId: order.libraryId, expiryDate: library?.expiryDate ?? null });
    }
    error(503, 'Payment could not be recorded right now. Please try again.');
  }
  return json({ status: 'paid', libraryId: order.libraryId, expiryDate });
};
