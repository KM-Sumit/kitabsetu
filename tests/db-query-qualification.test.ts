import assert from 'node:assert/strict';
import { test } from 'node:test';
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import { alias } from 'drizzle-orm/pg-core';
import { and, asc, eq } from 'drizzle-orm';
import * as schema from '../src/lib/server/db/schema';
import { activeApprovedMemberCount } from '../src/lib/server/db/library-queries';

const db = drizzle(postgres('postgresql://test:test@127.0.0.1:1/test'), { schema });

test('home and active-library subqueries qualify the correlated library id', () => {
  const library = alias(schema.libraries, 'l');
  const sql = db.select({ id: library.id, activeMembers: activeApprovedMemberCount })
    .from(library)
    .where(eq(library.status, 'approved'))
    .toSQL().sql;

  assert.match(sql, /s\.library_id = "l"\."id"/);
  assert.doesNotMatch(sql, /s\.library_id\s*=\s*"id"/);
});

test('joined admin, student and fee queries qualify their ids', () => {
  const admins = db.select({ userId: schema.users.id, libraryName: schema.libraries.name })
    .from(schema.users)
    .leftJoin(schema.libraries, eq(schema.libraries.adminId, schema.users.id))
    .where(eq(schema.users.role, 'library_admin'))
    .toSQL().sql;
  const students = db.select({ studentId: schema.students.id, name: schema.users.name })
    .from(schema.students)
    .innerJoin(schema.users, eq(schema.users.id, schema.students.userId))
    .where(eq(schema.students.libraryId, 'library-id'))
    .toSQL().sql;
  const fees = db.select({ name: schema.users.name, fee: schema.students.fee, paid: schema.feePayments.amount })
    .from(schema.students)
    .innerJoin(schema.users, eq(schema.users.id, schema.students.userId))
    .leftJoin(schema.feePayments, and(eq(schema.feePayments.studentId, schema.students.id), eq(schema.feePayments.feeMonth, '2026-12')))
    .where(eq(schema.students.libraryId, 'library-id'))
    .orderBy(asc(schema.users.name))
    .toSQL().sql;

  assert.match(admins, /"libraries"\."admin_id" = "library_app"\."users"\."id"/);
  assert.match(students, /"library_app"\."users"\."id" = "library_app"\."students"\."user_id"/);
  assert.match(fees, /"library_app"\."fee_payments"\."student_id" = "library_app"\."students"\."id"/);
});
