import { randomUUID } from 'node:crypto';
import { and, desc, eq, inArray, or } from 'drizzle-orm';
import { error, json } from '@sveltejs/kit';
import { z } from 'zod';
import { env } from '$env/dynamic/private';
import { db } from '$lib/server/db/client';
import {
  libraries, privacyConsents, registrationUploads, studentDocuments, studentFeeOrders, students, users,
} from '$lib/server/db/schema';
import { encryptAadhaar } from '$lib/server/auth/aadhaar';
import { passwordHash, passwordVerify } from '$lib/server/auth/password';
import { mobilePattern } from '$lib/server/auth/login';
import { razorpayClient } from '$lib/server/payments';
import { monthlyLibraryFee } from '$lib/server/student-data';
import { feeMonthInIndia } from '$lib/format';
import { generateMembershipCode, generateTransactionId, randomCode } from '$lib/server/uploads';
import type { RequestHandler } from './$types';

const phone = z.string().trim().regex(mobilePattern, 'Enter a valid 10 digit Indian mobile number.');
const normalizePhone = (value: string) => `+91${value.replace(/\D/g, '').slice(-10)}`;

const registrationSchema = z.object({
  registrationId: z.string().uuid(),
  fullName: z.string().trim().min(2, 'Enter your full name.').max(100, 'Name is too long.'),
  dateOfBirth: z.union([z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Enter a valid date of birth.'), z.literal('')]).optional().default(''),
  gender: z.enum(['male', 'female', 'other'], { message: 'Select your gender.' }),
  address: z.string().trim().min(5, 'Enter your full address.').max(300, 'Address is too long.'),
  aadhaarNumber: z.string().trim().regex(/^\d{12}$/, 'Enter the 12 digit Aadhaar number.'),
  mobile: phone,
  guardianMobile: phone,
  guardianName: z.string().trim().min(2, 'Enter your guardian’s name.').max(100),
  guardianRelation: z.string().trim().min(2, 'Select your guardian’s relation.').max(40),
  libraryId: z.string().uuid('Choose your library.'),
  password: z.string().min(6, 'Password must be at least 6 characters.').max(128),
  uploads: z.object({
    aadhaar_front: z.string().uuid('Upload the Aadhaar card front.'),
    aadhaar_back: z.union([z.literal(''), z.string().uuid('Upload a valid Aadhaar card back.')]).optional().default(''),
    photo: z.string().uuid('Upload your photo.'),
  }),
  privacyAccepted: z.literal(true, { message: 'Please accept the privacy policy and terms.' }),
  ageConfirmed: z.literal(true, { message: 'Please confirm the age or guardian authorization.' }),
});

type SubmitInput = z.infer<typeof registrationSchema>;

const rateWindowMs = 10 * 60 * 1000;
const rateLimit = new Map<string, { count: number; resetAt: number }>();
function checkRateLimit(address: string) {
  const now = Date.now();
  const entry = rateLimit.get(address);
  if (!entry || entry.resetAt <= now) {
    rateLimit.set(address, { count: 1, resetAt: now + rateWindowMs });
  } else {
    entry.count += 1;
    if (entry.count > 25) return false;
  }
  if (rateLimit.size > 5000) {
    for (const [key, value] of rateLimit) if (value.resetAt <= now) rateLimit.delete(key);
  }
  return true;
}

function fieldErrors(issues: z.core.$ZodIssue[]) {
  const errors: Record<string, string> = {};
  for (const issue of issues) {
    const key = issue.path.join('.') || 'form';
    if (!errors[key]) errors[key] = issue.message;
  }
  return errors;
}

async function findUserByMobile(mobile: string) {
  const local = mobile.replace(/\D/g, '').slice(-10);
  return db.query.users.findFirst({
    where: or(eq(users.mobile, mobile), eq(users.mobile, local), eq(users.mobile, `+91${local}`), eq(users.mobile, `91${local}`)),
  });
}

async function findUploads(registrationId: string, input: SubmitInput) {
  const wanted = Object.entries(input.uploads)
    .filter(([, id]) => Boolean(id))
    .map(([kind, id]) => ({ kind, id }));
  if (!wanted.length) return { ok: true as const, uploads: [] };
  const ids = wanted.map((item) => item.id);
  const rows = await db.select().from(registrationUploads)
    .where(and(eq(registrationUploads.registrationId, registrationId), inArray(registrationUploads.id, ids)));
  const map = new Map(rows.map((row) => [row.id, row]));
  for (const item of wanted) {
    const row = map.get(item.id);
    if (!row || row.kind !== item.kind) return { ok: false as const, error: `Upload the required ${item.kind.replaceAll('_', ' ')} file again.` };
  }
  return { ok: true as const, uploads: wanted.map((item) => map.get(item.id)!) };
}

export const POST: RequestHandler = async ({ request, getClientAddress }) => {
  let address = 'local';
  try { address = getClientAddress(); } catch { /* default key */ }
  if (!checkRateLimit(address)) error(429, 'Too many attempts. Please wait a few minutes and try again.');

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    error(400, 'Registration details could not be read. Please try again.');
  }
  const parsed = registrationSchema.safeParse(body);
  if (!parsed.success) {
    return json({ ok: false, errors: fieldErrors(parsed.error.issues) }, { status: 400 });
  }
  const input = parsed.data;

  if (input.dateOfBirth) {
    const dob = new Date(`${input.dateOfBirth}T12:00:00.000Z`);
    if (Number.isNaN(dob.getTime()) || dob.getTime() > Date.now() || dob.getUTCFullYear() < new Date().getUTCFullYear() - 120) {
      return json({ ok: false, errors: { dateOfBirth: 'Enter a valid date of birth.' } }, { status: 400 });
    }
  }

  let library;
  let uploadCheck;
  try {
    library = await db.query.libraries.findFirst({ where: and(eq(libraries.id, input.libraryId), eq(libraries.status, 'approved')) });
    uploadCheck = await findUploads(input.registrationId, input);
  } catch (cause) {
    console.error('Registration validation lookup failed:', cause);
    error(503, 'Registration is temporarily unavailable. Please try again.');
  }
  if (!library) return json({ ok: false, errors: { libraryId: 'Choose an approved library.' } }, { status: 400 });
  if (!uploadCheck.ok) return json({ ok: false, errors: { uploads: uploadCheck.error } }, { status: 400 });
  const uploadedIds = uploadCheck.uploads.map((upload) => upload.id);

  const monthlyFee = monthlyLibraryFee();
  const mobile = normalizePhone(input.mobile);
  const guardianMobile = normalizePhone(input.guardianMobile);

  let aadhaarEncrypted: string;
  try {
    aadhaarEncrypted = encryptAadhaar(input.aadhaarNumber);
  } catch (cause) {
    console.error('Aadhaar encryption failed:', cause);
    error(503, 'Registration is temporarily unavailable. Please try again later.');
  }

  let existingUser;
  try {
    existingUser = await findUserByMobile(mobile);
  } catch (cause) {
    console.error('Registration account lookup failed:', cause);
    error(503, 'Registration is temporarily unavailable. Please try again.');
  }

  let userId: string;
  let studentId: string;
  let studentName: string;

  if (existingUser) {
    if (existingUser.role !== 'student') {
      return json({ ok: false, errors: { mobile: 'This mobile number is already linked to another account. Sign in instead.' } }, { status: 409 });
    }
    if (!(await passwordVerify(input.password, existingUser.passwordHash))) {
      return json({ ok: false, errors: { password: 'This mobile number is already registered. Enter its existing password or sign in.' } }, { status: 409 });
    }
    let existingStudent;
    try {
      [existingStudent] = await db.select().from(students).where(eq(students.userId, existingUser.id)).orderBy(desc(students.requestedAt)).limit(1);
    } catch (cause) {
      console.error('Existing student lookup failed:', cause);
      error(503, 'Registration is temporarily unavailable. Please try again.');
    }
    if (existingUser.active || (existingStudent && existingStudent.status === 'approved')) {
      return json({ ok: false, errors: { mobile: 'This account is already active. Please sign in to continue.' } }, { status: 409 });
    }
    userId = existingUser.id;
    studentId = existingStudent?.id ?? randomUUID();
    studentName = input.fullName;
    const isNewStudentRow = !existingStudent;
    try {
      await db.transaction(async (tx) => {
        await tx.update(users).set({ name: input.fullName, mobile }).where(eq(users.id, userId));
        if (!isNewStudentRow) {
          await tx.update(students).set({
            libraryId: library.id, dateOfBirth: input.dateOfBirth || null, gender: input.gender,
            address: input.address, guardianName: input.guardianName, guardianRelation: input.guardianRelation,
            parentMobile: guardianMobile, aadhaarEncrypted, aadhaarLast4: input.aadhaarNumber.slice(-4),
            fee: String(monthlyFee), status: 'pending',
          }).where(eq(students.id, studentId));
        } else {
          await tx.insert(students).values({
            id: studentId, userId, libraryId: library.id, dateOfBirth: input.dateOfBirth || null,
            gender: input.gender, address: input.address, guardianName: input.guardianName,
            guardianRelation: input.guardianRelation, parentMobile: guardianMobile,
            aadhaarEncrypted, aadhaarLast4: input.aadhaarNumber.slice(-4), fee: String(monthlyFee),
            status: 'pending', membershipCode: await generateMembershipCode(),
          });
        }
        await upsertDocuments(tx, studentId, uploadCheck.uploads);
        if (uploadedIds.length) {
          await tx.update(registrationUploads).set({ consumed: true })
            .where(inArray(registrationUploads.id, uploadedIds));
        }
        await tx.insert(privacyConsents).values({
          id: randomUUID(), userId, subjectMobile: mobile,
          consentType: 'student_registration_sensitive_data_and_guardian_attestation', policyVersion: '2027-01-01-v1',
        });
      });
    } catch (cause) {
      console.error('Registration update failed:', cause);
      error(503, 'Registration could not be saved right now. Please try again.');
    }
  } else {
    userId = randomUUID();
    studentId = randomUUID();
    studentName = input.fullName;
    let hash: string;
    try {
      hash = await passwordHash(input.password);
    } catch (cause) {
      console.error('Password hashing failed:', cause);
      error(503, 'Registration is temporarily unavailable. Please try again.');
    }
    try {
      await db.transaction(async (tx) => {
        await tx.insert(users).values({
          id: userId, role: 'student', name: input.fullName, mobile, passwordHash: hash, active: false,
        });
        await tx.insert(students).values({
          id: studentId, userId, libraryId: library.id, dateOfBirth: input.dateOfBirth || null,
          gender: input.gender, address: input.address, guardianName: input.guardianName,
          guardianRelation: input.guardianRelation, parentMobile: guardianMobile,
          aadhaarEncrypted, aadhaarLast4: input.aadhaarNumber.slice(-4), fee: String(monthlyFee),
          status: 'pending', membershipCode: await generateMembershipCode(),
        });
        await upsertDocuments(tx, studentId, uploadCheck.uploads);
        if (uploadedIds.length) {
          await tx.update(registrationUploads).set({ consumed: true })
            .where(inArray(registrationUploads.id, uploadedIds));
        }
        await tx.insert(privacyConsents).values({
          id: randomUUID(), userId, subjectMobile: mobile,
          consentType: 'student_registration_sensitive_data_and_guardian_attestation', policyVersion: '2027-01-01-v1',
        });
      });
    } catch (cause) {
      console.error('Student registration transaction failed:', cause);
      const code = typeof cause === 'object' && cause !== null && 'code' in cause ? String((cause as { code?: unknown }).code) : '';
      if (code === '23505') {
        return json({ ok: false, errors: { mobile: 'This mobile number may already have an account. Sign in or contact your library.' } }, { status: 409 });
      }
      error(503, 'Registration could not be saved right now. Please try again.');
    }
  }

  if (!env.RAZORPAY_KEY_ID || !env.RAZORPAY_KEY_SECRET) {
    return json({
      ok: true,
      mode: 'manual',
      pending: true,
      studentId,
      name: studentName,
      message: 'Registration saved. Online fee payment is not available right now — your library team will confirm your fee and activate your account.',
    });
  }

  const amountPaise = Math.round(monthlyFee * 100);
  if (!Number.isSafeInteger(amountPaise) || amountPaise < 100) error(500, 'Library fee is not configured.');
  try {
    const order = await razorpayClient().orders.create({
      amount: amountPaise,
      currency: 'INR',
      receipt: `reg_${studentId.replaceAll('-', '').slice(0, 20)}_${randomCode(4)}`.slice(0, 40),
      notes: { studentId, libraryId: library.id, registrationId: input.registrationId },
    });
    await db.insert(studentFeeOrders).values({
      id: randomUUID(), studentId, libraryId: library.id, amount: String(monthlyFee),
      feeMonth: feeMonthInIndia(), status: 'created', gatewayOrderId: order.id,
      transactionId: generateTransactionId(),
    });
    return json({
      ok: true,
      mode: 'razorpay',
      orderId: order.id,
      amount: order.amount,
      currency: order.currency,
      keyId: env.RAZORPAY_KEY_ID,
      name: 'KitabSetu',
      description: `Library fee · ${library.name}`,
      prefill: { name: input.fullName, contact: mobile },
      notes: { studentId, libraryId: library.id },
    });
  } catch (cause) {
    console.error('Registration payment order creation failed:', cause);
    error(503, 'Your registration is saved, but online payment could not start. Please try again.');
  }
};

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];
type UploadRow = typeof registrationUploads.$inferSelect;

async function upsertDocuments(tx: Tx, studentId: string, uploads: UploadRow[]) {
  for (const upload of uploads) {
    const existing = await tx.query.studentDocuments.findFirst({
      where: and(eq(studentDocuments.studentId, studentId), eq(studentDocuments.kind, upload.kind)),
    });
    if (existing) {
      await tx.update(studentDocuments).set({
        originalName: upload.originalName, mimeType: upload.mimeType, sizeBytes: upload.sizeBytes,
        storage: upload.storage, objectKey: upload.objectKey, createdAt: new Date(),
      }).where(eq(studentDocuments.id, existing.id));
    } else {
      await tx.insert(studentDocuments).values({
        id: randomUUID(), studentId, kind: upload.kind, originalName: upload.originalName,
        mimeType: upload.mimeType, sizeBytes: upload.sizeBytes, storage: upload.storage,
        objectKey: upload.objectKey,
      });
    }
  }
}
