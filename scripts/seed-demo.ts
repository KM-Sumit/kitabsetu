import 'dotenv/config';
import { randomBytes, randomUUID, createCipheriv } from 'node:crypto';
import argon2 from 'argon2';
import { and, eq, gt } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as schema from '../src/lib/server/db/schema';
import {
  attendance, feePayments, libraries, libraryFloors, notices, privacyConsents, students, subscriptions, users,
} from '../src/lib/server/db/schema';

if (process.env.NODE_ENV === 'production') throw new Error('Refusing to seed demo credentials in production.');
const url = process.env.DATABASE_URL;
if (!url) throw new Error('Set DATABASE_URL to the local demo database first.');
const parsed = new URL(url);
if (!['localhost', '127.0.0.1', '::1'].includes(parsed.hostname) || parsed.pathname.replace(/^\//, '') !== 'kitabsetu') {
  throw new Error('Demo seeding is restricted to the local kitabsetu database.');
}
const aadhaarKey = Buffer.from(process.env.AADHAAR_ENCRYPTION_KEY_BASE64 || '', 'base64');
if (aadhaarKey.length !== 32) throw new Error('Set AADHAAR_ENCRYPTION_KEY_BASE64 to a base64-encoded 32-byte key.');

const connection = postgres(url, { max: 2, ssl: false });
const db = drizzle(connection, { schema });

const ADMIN_PASSWORD = 'DemoLibraryAdmin#123';
const STUDENT_PASSWORD = 'DemoStudent#123';

type DemoAccount = { mobile: string; name: string; username: string; password: string };

const demo = {
  superAdmin: { mobile: '+919900000001', name: 'Demo Super Admin', username: 'demo-super-admin', password: 'DemoSuperAdmin#123' },
  libraryAdmin: { mobile: '+919900000002', name: 'Demo Library Admin', username: 'demo-library-admin', password: ADMIN_PASSWORD },
  student: { mobile: '+919900000003', name: 'Demo Student', username: 'demo-student', password: STUDENT_PASSWORD },
};

type DemoMember = {
  mobile: string;
  name: string;
  username: string;
  status: 'approved' | 'pending';
  floorNumber: number;
  seatNumber: number | null;
  fee: string;
  feePaid: boolean;
  aadhaar: string;
  gender?: string;
  dateOfBirth?: string;
  address?: string;
  guardianName?: string;
  guardianRelation?: string;
  parentMobile?: string;
  emergencyMobile?: string;
};

type DemoLibrary = {
  admin: DemoAccount;
  name: string;
  place: string;
  floors: { name: string; seatCount: number }[];
  notices: { title: string; message: string }[];
  members: DemoMember[];
};

const demoLibraries: DemoLibrary[] = [
  {
    admin: demo.libraryAdmin,
    name: 'KitabSetu Demo Library',
    place: 'Bhopal, Madhya Pradesh',
    floors: [
      { name: 'Ground floor', seatCount: 20 },
      { name: 'Floor 2', seatCount: 20 },
      { name: 'Floor 3', seatCount: 20 },
    ],
    notices: [
      { title: 'Welcome to KitabSetu Demo Library', message: 'Quiet study floors are open from 7:00 AM to 10:00 PM. Please carry your membership QR for attendance.' },
      { title: 'Monthly fee reminder', message: 'Please pay your monthly library fee at the front desk or through the student app before the 10th.' },
    ],
    members: [
      {
        ...demo.student,
        status: 'approved', floorNumber: 2, seatNumber: 1, fee: '1', feePaid: false, aadhaar: '999999990019',
      },
      {
        mobile: '+919900000011', name: 'Aarav Sharma', username: 'demo-student-aarav', status: 'approved',
        floorNumber: 1, seatNumber: 2, fee: '450.00', feePaid: true, aadhaar: '999999990011',
        gender: 'male', dateOfBirth: '2004-06-14', address: 'Arera Colony, Bhopal', guardianName: 'Rakesh Sharma',
        guardianRelation: 'Father', parentMobile: '+919900000012', emergencyMobile: '+919900000013',
      },
      {
        mobile: '+919900000021', name: 'Diya Verma', username: 'demo-student-diya', status: 'approved',
        floorNumber: 1, seatNumber: 3, fee: '450.00', feePaid: true, aadhaar: '999999990021',
        gender: 'female', dateOfBirth: '2005-02-08', address: 'Kolar Road, Bhopal', guardianName: 'Meena Verma',
        guardianRelation: 'Mother', parentMobile: '+919900000022', emergencyMobile: '+919900000023',
      },
      {
        mobile: '+919900000031', name: 'Kabir Khan', username: 'demo-student-kabir', status: 'approved',
        floorNumber: 3, seatNumber: 4, fee: '450.00', feePaid: false, aadhaar: '999999990031',
        gender: 'male', dateOfBirth: '2003-11-22', address: 'MP Nagar, Bhopal', guardianName: 'Imran Khan',
        guardianRelation: 'Father', parentMobile: '+919900000032', emergencyMobile: '+919900000033',
      },
    ],
  },
  {
    admin: {
      mobile: '+919900000006', name: 'Demo Vidya Admin', username: 'demo-vidya-admin', password: ADMIN_PASSWORD,
    },
    name: 'Vidya Study Hub',
    place: 'Indore, Madhya Pradesh',
    floors: [
      { name: 'Ground floor', seatCount: 20 },
      { name: 'Floor 2', seatCount: 20 },
    ],
    notices: [
      { title: 'Morning shift timings', message: 'The reading hall opens at 6:30 AM. Lockers are available on request at the help desk.' },
    ],
    members: [
      {
        mobile: '+919900000041', name: 'Ishita Patel', username: 'demo-student-ishita', status: 'approved',
        floorNumber: 1, seatNumber: 1, fee: '500.00', feePaid: true, aadhaar: '999999990041',
        gender: 'female', dateOfBirth: '2004-09-18', address: 'Vijay Nagar, Indore', guardianName: 'Sunil Patel',
        guardianRelation: 'Father', parentMobile: '+919900000042', emergencyMobile: '+919900000043',
      },
      {
        mobile: '+919900000051', name: 'Rohan Mehta', username: 'demo-student-rohan', status: 'approved',
        floorNumber: 1, seatNumber: 2, fee: '500.00', feePaid: true, aadhaar: '999999990051',
        gender: 'male', dateOfBirth: '2005-04-02', address: 'Palasia, Indore', guardianName: 'Neha Mehta',
        guardianRelation: 'Mother', parentMobile: '+919900000052', emergencyMobile: '+919900000053',
      },
      {
        mobile: '+919900000061', name: 'Sneha Jain', username: 'demo-student-sneha', status: 'pending',
        floorNumber: 1, seatNumber: null, fee: '500.00', feePaid: false, aadhaar: '999999990061',
        gender: 'female', dateOfBirth: '2006-01-11', address: 'Sudama Nagar, Indore', guardianName: 'Anil Jain',
        guardianRelation: 'Father', parentMobile: '+919900000062', emergencyMobile: '+919900000063',
      },
    ],
  },
  {
    admin: {
      mobile: '+919900000007', name: 'Demo Saraswati Admin', username: 'demo-saraswati-admin', password: ADMIN_PASSWORD,
    },
    name: 'Saraswati Reading Room',
    place: 'Jabalpur, Madhya Pradesh',
    floors: [
      { name: 'Ground floor', seatCount: 15 },
      { name: 'Floor 2', seatCount: 15 },
    ],
    notices: [
      { title: 'Weekend study hours', message: 'The reading room stays open from 8:00 AM to 8:00 PM on Saturdays and Sundays.' },
    ],
    members: [
      {
        mobile: '+919900000071', name: 'Ananya Mishra', username: 'demo-student-ananya', status: 'approved',
        floorNumber: 1, seatNumber: 1, fee: '400.00', feePaid: true, aadhaar: '999999990071',
        gender: 'female', dateOfBirth: '2004-12-05', address: 'Wright Town, Jabalpur', guardianName: 'Sanjay Mishra',
        guardianRelation: 'Father', parentMobile: '+919900000072', emergencyMobile: '+919900000073',
      },
      {
        mobile: '+919900000081', name: 'Vivaan Tiwari', username: 'demo-student-vivaan', status: 'approved',
        floorNumber: 2, seatNumber: 2, fee: '400.00', feePaid: false, aadhaar: '999999990081',
        gender: 'male', dateOfBirth: '2005-07-27', address: 'Napier Town, Jabalpur', guardianName: 'Ritu Tiwari',
        guardianRelation: 'Mother', parentMobile: '+919900000082', emergencyMobile: '+919900000083',
      },
    ],
  },
];

const passwordHashes = new Map<string, string>();
async function hashPassword(password: string) {
  const cached = passwordHashes.get(password);
  if (cached) return cached;
  const hash = await argon2.hash(password, { type: argon2.argon2id });
  passwordHashes.set(password, hash);
  return hash;
}

async function ensureUser(account: DemoAccount, role: string) {
  const passwordHash = await hashPassword(account.password);
  const existing = await db.query.users.findFirst({ where: eq(users.mobile, account.mobile) });
  if (existing) {
    await db.update(users).set({
      name: account.name, username: account.username, role, passwordHash, active: true, passwordResetRequired: false,
    }).where(eq(users.id, existing.id));
    return existing.id;
  }
  const id = randomUUID();
  await db.insert(users).values({
    id, role, name: account.name, username: account.username, mobile: account.mobile, passwordHash, active: true,
  });
  return id;
}

function encryptAadhaar(number: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', aadhaarKey, iv);
  const ciphertext = Buffer.concat([cipher.update(number, 'utf8'), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), ciphertext]).toString('base64');
}

function dateInIndia(date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(date);
  const pick = (type: string) => parts.find((part) => part.type === type)?.value ?? '';
  return `${pick('year')}-${pick('month')}-${pick('day')}`;
}

function addMonths(date: string, months: number) {
  const [year, month, day] = date.split('-').map(Number);
  const targetIndex = (month - 1) + months;
  const targetYear = year + Math.floor(targetIndex / 12);
  const targetMonth = ((targetIndex % 12) + 12) % 12;
  const lastDay = new Date(Date.UTC(targetYear, targetMonth + 1, 0)).getUTCDate();
  return `${targetYear}-${String(targetMonth + 1).padStart(2, '0')}-${String(Math.min(day, lastDay)).padStart(2, '0')}`;
}

async function ensureLibrary(admin: DemoAccount, spec: DemoLibrary, superAdminId: string) {
  const adminId = await ensureUser(admin, 'library_admin');
  const seatCount = spec.floors.reduce((sum, floor) => sum + floor.seatCount, 0);
  const today = dateInIndia();
  const expiryDate = addMonths(today, 1);

  let library = await db.query.libraries.findFirst({ where: eq(libraries.adminId, adminId) });
  if (library) {
    await db.update(libraries).set({
      name: spec.name, place: spec.place, floorCount: spec.floors.length, seatCount,
      status: 'approved', subscriptionStatus: 'active', expiryDate,
    }).where(eq(libraries.id, library.id));
    const updated = await db.query.libraries.findFirst({ where: eq(libraries.id, library.id) });
    if (updated) library = updated;
  } else {
    const id = randomUUID();
    await db.insert(libraries).values({
      id, adminId, name: spec.name, place: spec.place, seatCount, floorCount: spec.floors.length,
      status: 'approved', subscriptionStatus: 'active', expiryDate, publicCode: `DEMO-${id.slice(0, 8).toUpperCase()}`,
    });
    library = await db.query.libraries.findFirst({ where: eq(libraries.id, id) });
  }
  if (!library) throw new Error(`Could not create the demo library ${spec.name}.`);

  for (const [index, floor] of spec.floors.entries()) {
    const floorNumber = index + 1;
    await db.insert(libraryFloors).values({
      id: `${library.id}:floor:${floorNumber}`, libraryId: library.id, floorNumber,
      floorName: floor.name, seatCount: floor.seatCount,
    }).onConflictDoUpdate({
      target: [libraryFloors.libraryId, libraryFloors.floorNumber],
      set: { floorName: floor.name, seatCount: floor.seatCount },
    });
  }
  await db.delete(libraryFloors).where(and(eq(libraryFloors.libraryId, library.id), gt(libraryFloors.floorNumber, spec.floors.length)));

  await db.insert(subscriptions).values({
    id: `demo-subscription:${library.id}`, libraryId: library.id, plan: 'Basic', amount: '1.00',
    startsOn: today, endsOn: expiryDate, paymentStatus: 'paid', recordedBy: superAdminId,
  }).onConflictDoUpdate({
    target: subscriptions.id,
    set: { libraryId: library.id, plan: 'Basic', amount: '1.00', startsOn: today, endsOn: expiryDate, paymentStatus: 'paid', recordedBy: superAdminId },
  });

  for (const [index, notice] of spec.notices.entries()) {
    const noticeId = `demo-notice:${library.id}:${index + 1}`;
    await db.insert(notices).values({
      id: noticeId, libraryId: library.id, title: notice.title, message: notice.message,
      createdAt: new Date(Date.now() - (index + 1) * 2 * 24 * 60 * 60 * 1000),
    }).onConflictDoUpdate({
      target: notices.id,
      set: { libraryId: library.id, title: notice.title, message: notice.message },
    });
  }

  for (const member of spec.members) {
    const userId = await ensureUser({ ...member, password: STUDENT_PASSWORD }, 'student');
    let student = await db.query.students.findFirst({
      where: and(eq(students.userId, userId), eq(students.libraryId, library.id)),
    });
    const validTill = member.status === 'approved' && member.feePaid ? expiryDate : null;
    if (student) {
      await db.update(students).set({
        status: member.status, floorNumber: member.floorNumber, seatNumber: member.seatNumber,
        seatShift: 'full_day', fee: member.fee, membershipValidTill: validTill,
        dateOfBirth: member.dateOfBirth ?? null, gender: member.gender ?? null, address: member.address ?? null,
        guardianName: member.guardianName ?? null, guardianRelation: member.guardianRelation ?? null,
        parentMobile: member.parentMobile ?? null, emergencyMobile: member.emergencyMobile ?? null,
        aadhaarLast4: member.aadhaar.slice(-4),
      }).where(eq(students.id, student.id));
      const updated = await db.query.students.findFirst({ where: eq(students.id, student.id) });
      if (updated) student = updated;
    } else {
      const id = randomUUID();
      await db.insert(students).values({
        id, userId, libraryId: library.id, status: member.status, floorNumber: member.floorNumber,
        seatNumber: member.seatNumber, seatShift: 'full_day', fee: member.fee, membershipValidTill: validTill,
        membershipCode: `DEMO-${id.slice(0, 8).toUpperCase()}`, aadhaarEncrypted: encryptAadhaar(member.aadhaar),
        aadhaarLast4: member.aadhaar.slice(-4), parentMobile: member.parentMobile ?? null,
        emergencyMobile: member.emergencyMobile ?? null, whatsappOptIn: false,
        dateOfBirth: member.dateOfBirth ?? null, gender: member.gender ?? null, address: member.address ?? null,
        guardianName: member.guardianName ?? null, guardianRelation: member.guardianRelation ?? null,
      });
      student = await db.query.students.findFirst({ where: eq(students.id, id) });
    }
    if (!student) throw new Error(`Could not create the demo student ${member.name}.`);

    const existingConsent = await db.query.privacyConsents.findFirst({
      where: and(eq(privacyConsents.userId, userId), eq(privacyConsents.consentType, 'local_demo_seed')),
    });
    if (!existingConsent) {
      await db.insert(privacyConsents).values({
        id: `demo-consent:${userId}`, userId, subjectMobile: member.mobile,
        consentType: 'local_demo_seed', policyVersion: 'local-demo',
      });
    }

    if (member.status !== 'approved') continue;

    if (member.feePaid) {
      const feeMonth = today.slice(0, 7);
      const paymentId = `demo-fee:${student.id}:${feeMonth}`;
      await db.insert(feePayments).values({
        id: paymentId, studentId: student.id, libraryId: library.id, amount: member.fee,
        feeMonth, paidOn: today, note: 'Demo fee payment', recordedBy: adminId,
        transactionId: `KS${student.id.replace(/\D/g, '').padEnd(8, '0').slice(0, 8)}`,
        validTill, paymentMethod: 'manual',
      }).onConflictDoUpdate({
        target: [feePayments.studentId, feePayments.feeMonth],
        set: { amount: member.fee, paidOn: today, validTill, note: 'Demo fee payment', recordedBy: adminId },
      });
    }

    for (let offset = 0; offset < 8; offset += 1) {
      if (offset % 3 === 2 && member.username !== 'demo-student') continue;
      const day = new Date(Date.now() - offset * 24 * 60 * 60 * 1000);
      const date = dateInIndia(day);
      const checkInAt = new Date(`${date}T04:30:00.000Z`);
      const checkOutAt = new Date(`${date}T08:00:00.000Z`);
      await db.insert(attendance).values({
        id: `demo-attendance:${student.id}:${date}`, studentId: student.id, libraryId: library.id,
        checkInAt, checkOutAt,
      }).onConflictDoNothing();
    }
  }

  return { library, adminId, seatCount, memberCount: spec.members.filter((member) => member.status === 'approved').length };
}

try {
  const superAdminId = await ensureUser(demo.superAdmin, 'super_admin');
  const seeded = [];
  for (const spec of demoLibraries) {
    seeded.push(await ensureLibrary(spec.admin, spec, superAdminId));
  }

  console.log('Local demo accounts and libraries ready:');
  for (const item of seeded) {
    console.log(`- ${item.library.name} — ${item.library.place} (${item.seatCount} seats, ${item.memberCount} active members)`);
  }
  console.log(`Super Admin: ${demo.superAdmin.mobile} (or ${demo.superAdmin.username}) / ${demo.superAdmin.password}`);
  for (const spec of demoLibraries) {
    console.log(`Library Admin (${spec.name}): ${spec.admin.mobile} (or ${spec.admin.username}) / ${spec.admin.password}`);
  }
  console.log(`Student (Demo Student): ${demo.student.mobile} (or ${demo.student.username}) / ${demo.student.password}`);
  console.log(`Other demo students use password ${STUDENT_PASSWORD} with their username (for example demo-student-aarav).`);
  console.log(`Seeded by local Super Admin account ${superAdminId}.`);
} finally {
  await connection.end();
}
