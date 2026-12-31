import 'dotenv/config';
import { randomBytes, randomUUID, createCipheriv } from 'node:crypto';
import argon2 from 'argon2';
import { and, eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as schema from '../src/lib/server/db/schema';
import { libraryFloors, libraries, privacyConsents, students, users } from '../src/lib/server/db/schema';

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
const demo = {
  superAdmin: { mobile: '+919900000001', name: 'Demo Super Admin', username: 'demo-super-admin', password: 'DemoSuperAdmin#123' },
  libraryAdmin: { mobile: '+919900000002', name: 'Demo Library Admin', username: 'demo-library-admin', password: 'DemoLibraryAdmin#123' },
  student: { mobile: '+919900000003', name: 'Demo Student', username: 'demo-student', password: 'DemoStudent#123' },
};

async function ensureUser(account: typeof demo.superAdmin, role: string) {
  const passwordHash = await argon2.hash(account.password, { type: argon2.argon2id });
  const existing = await db.query.users.findFirst({ where: eq(users.mobile, account.mobile) });
  if (existing) {
    await db.update(users).set({ name: account.name, username: account.username, role, passwordHash, active: true, passwordResetRequired: false }).where(eq(users.id, existing.id));
    return existing.id;
  }
  const id = randomUUID();
  await db.insert(users).values({ id, role, name: account.name, username: account.username, mobile: account.mobile, passwordHash, active: true });
  return id;
}

try {
  const superAdminId = await ensureUser(demo.superAdmin, 'super_admin');
  const adminId = await ensureUser(demo.libraryAdmin, 'library_admin');
  const studentUserId = await ensureUser(demo.student, 'student');

  let library = await db.query.libraries.findFirst({ where: eq(libraries.adminId, adminId) });
  if (!library) {
    const id = randomUUID();
    await db.insert(libraries).values({ id, adminId, name: 'KitabSetu Demo Library', place: 'Local testing', seatCount: 60, floorCount: 3, status: 'approved', subscriptionStatus: 'active', publicCode: `LOCAL-${id.slice(0, 8).toUpperCase()}` });
    library = await db.query.libraries.findFirst({ where: eq(libraries.id, id) });
  }
  if (!library) throw new Error('Could not create the demo library.');
  await db.update(libraries).set({ floorCount: 3, seatCount: 60, status: 'approved', subscriptionStatus: 'active' }).where(eq(libraries.id, library.id));
  for (const floor of [{ n: 1, name: 'Ground floor' }, { n: 2, name: 'Floor 2' }, { n: 3, name: 'Floor 3' }]) {
    await db.insert(libraryFloors).values({ id: `${library.id}:floor:${floor.n}`, libraryId: library.id, floorNumber: floor.n, floorName: floor.name, seatCount: 20 })
      .onConflictDoUpdate({ target: [libraryFloors.libraryId, libraryFloors.floorNumber], set: { floorName: floor.name, seatCount: 20 } });
  }

  let student = await db.query.students.findFirst({ where: and(eq(students.userId, studentUserId), eq(students.libraryId, library.id)) });
  if (!student) {
    const iv = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', aadhaarKey, iv);
    const ciphertext = Buffer.concat([cipher.update('999999990019', 'utf8'), cipher.final()]);
    const aadhaarEncrypted = Buffer.concat([iv, cipher.getAuthTag(), ciphertext]).toString('base64');
    const id = randomUUID();
    await db.insert(students).values({ id, userId: studentUserId, libraryId: library.id, floorNumber: 2, seatNumber: 1, fee: '1', status: 'approved', membershipCode: `DEMO-${id.slice(0, 8).toUpperCase()}`, aadhaarEncrypted, aadhaarLast4: '0019', parentMobile: '+919900000004', emergencyMobile: '+919900000005', whatsappOptIn: false });
    student = await db.query.students.findFirst({ where: eq(students.id, id) });
    await db.insert(privacyConsents).values({ id: randomUUID(), userId: studentUserId, subjectMobile: demo.student.mobile, consentType: 'local_demo_seed', policyVersion: 'local-demo' });
  }
  if (student) await db.update(students).set({ status: 'approved', floorNumber: 2, seatNumber: 1 }).where(eq(students.id, student.id));
  await db.update(users).set({ active: true }).where(eq(users.id, studentUserId));

  console.log(`Local demo accounts ready for ${library.name}.`);
  console.log(`Super Admin: ${demo.superAdmin.mobile} / ${demo.superAdmin.password}`);
  console.log(`Library Admin: ${demo.libraryAdmin.mobile} / ${demo.libraryAdmin.password}`);
  console.log(`Student: ${demo.student.mobile} / ${demo.student.password}`);
  console.log('Demo student: floor 2, seat 1, unpaid fee ₹1; WhatsApp opt-in is off.');
  console.log(`Seeded by local Super Admin account ${superAdminId}.`);
} finally {
  await connection.end();
}
