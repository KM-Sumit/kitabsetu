import { and, desc, eq } from 'drizzle-orm';
import { error } from '@sveltejs/kit';
import { db } from '$lib/server/db/client';
import { feePayments } from '$lib/server/db/schema';
import { getStudentContext, publicTransactionId } from '$lib/server/student-data';
import { createSimplePdf } from '$lib/server/pdf';
import { addMonths, formatDate } from '$lib/format';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ locals, url }) => {
  if (!locals.user || locals.user.role !== 'student') error(401, 'Student sign-in is required.');
  const context = await getStudentContext(locals.user.sub);
  if (!context) error(404, 'Student profile not found.');
  const paymentId = url.searchParams.get('payment');
  let payment;
  if (paymentId) {
    payment = await db.query.feePayments.findFirst({
      where: and(eq(feePayments.id, paymentId), eq(feePayments.studentId, context.student.id)),
    });
  } else {
    [payment] = await db.select().from(feePayments)
      .where(eq(feePayments.studentId, context.student.id))
      .orderBy(desc(feePayments.paidOn), desc(feePayments.createdAt)).limit(1);
  }
  if (!payment) error(404, 'No fee payment is recorded yet.');

  const transactionId = publicTransactionId(payment);
  const validTill = payment.validTill || addMonths(payment.paidOn, 1);
  const amount = Number(payment.amount);
  const amountLabel = `Rs. ${amount.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
  const pdf = createSimplePdf('Fee Receipt', [
    { text: `Receipt No: ${transactionId}`, bold: true, size: 12 },
    { text: `Student Name: ${context.user.name}`, gapBefore: 22 },
    { text: `Student ID: ${context.student.membershipCode ?? context.student.id.slice(0, 8).toUpperCase()}` },
    { text: `Library: ${context.library.name}${context.library.place ? `, ${context.library.place}` : ''}` },
    { text: `Amount Paid: ${amountLabel}`, bold: true, size: 13, gapBefore: 30, color: [0.043, 0.353, 0.165] },
    { text: `Paid On: ${formatDate(payment.paidOn)}` },
    { text: `Valid Till: ${formatDate(validTill)}` },
    { text: `Payment Method: ${payment.paymentMethod === 'razorpay' ? 'Online payment (Razorpay)' : 'Recorded by library'}` },
    { text: `Transaction ID: ${transactionId}` },
    { text: `Fee Month: ${payment.feeMonth}` },
    { text: `Note: ${payment.note || 'Library membership fee'}`, gapBefore: 26 },
    { text: 'This is a computer-generated receipt for your library membership fee.', size: 10, gapBefore: 34, color: [0.4, 0.47, 0.42] },
  ]);

  return new Response(Buffer.from(pdf), {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="KitabSetu-Receipt-${transactionId}.pdf"`,
      'Cache-Control': 'private, no-store',
    },
  });
};
