import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomBytes, randomUUID } from 'node:crypto';
import bcrypt from 'bcryptjs';
import postgres from 'postgres';

const url = process.env.DATABASE_URL?.trim();
if (!url) {
  console.error('DATABASE_URL is required to bootstrap the database.');
  process.exit(1);
}
try {
  const parsed = new URL(url);
  if (!['postgres:', 'postgresql:'].includes(parsed.protocol)) {
    console.error(`DATABASE_URL must use the PostgreSQL protocol (postgres:// or postgresql://), received ${parsed.protocol}`);
    process.exit(1);
  }
} catch {
  console.error('DATABASE_URL must be a valid PostgreSQL connection URL.');
  process.exit(1);
}

const ssl = process.env.DATABASE_SSL === 'require' ? 'require' : false;
const sql = postgres(url, { max: 1, ssl, connect_timeout: 20, connection: { application_name: 'kitabsetu-bootstrap' }, onnotice: () => {} });
const root = join(dirname(fileURLToPath(import.meta.url)), '..');

try {
  await sql.unsafe(`
    CREATE SCHEMA IF NOT EXISTS extensions;
    CREATE EXTENSION IF NOT EXISTS btree_gist WITH SCHEMA extensions;
  `).simple();

  const [{ exists }] = await sql`select to_regclass('library_app.users') is not null as exists`;
  if (!exists) {
    const baseMigrationPath = join(root, 'supabase/migrations/20261212000100_library_app_postgres.sql');
    const baseMigration = await readFile(baseMigrationPath, 'utf8');
    // Self-hosted Postgres does not have Supabase's anon/authenticated roles.
    const prepared = baseMigration.replace(
      'REVOKE ALL ON SCHEMA library_app FROM PUBLIC, anon, authenticated;',
      'REVOKE ALL ON SCHEMA library_app FROM PUBLIC;'
    );
    await sql.unsafe(prepared).simple();
    console.log('Applied base KitabSetu schema.');
  } else {
    console.log('Base KitabSetu schema already present.');
  }

  await sql.unsafe(`
    ALTER TABLE library_app.libraries ADD COLUMN IF NOT EXISTS floor_count integer NOT NULL DEFAULT 1;
    ALTER TABLE library_app.students ADD COLUMN IF NOT EXISTS floor_number integer NOT NULL DEFAULT 1;
    ALTER TABLE library_app.students ADD COLUMN IF NOT EXISTS aadhaar_encrypted text;
    ALTER TABLE library_app.students ADD COLUMN IF NOT EXISTS aadhaar_last4 char(4);
    ALTER TABLE library_app.students ADD COLUMN IF NOT EXISTS parent_mobile text;
    ALTER TABLE library_app.students ADD COLUMN IF NOT EXISTS emergency_mobile text;
    ALTER TABLE library_app.students ADD COLUMN IF NOT EXISTS whatsapp_opt_in boolean NOT NULL DEFAULT false;
    ALTER TABLE library_app.users ADD COLUMN IF NOT EXISTS password_reset_required boolean NOT NULL DEFAULT false;
    ALTER TABLE library_app.users ADD COLUMN IF NOT EXISTS temporary_password_encrypted text;
    ALTER TABLE library_app.users ADD COLUMN IF NOT EXISTS session_version integer NOT NULL DEFAULT 0;
    CREATE TABLE IF NOT EXISTS library_app.library_floors (
      id text PRIMARY KEY,
      library_id text NOT NULL REFERENCES library_app.libraries(id),
      floor_number integer NOT NULL CHECK (floor_number > 0),
      floor_name text NOT NULL,
      seat_count integer NOT NULL CHECK (seat_count >= 0),
      CONSTRAINT library_floors_number_unique UNIQUE (library_id, floor_number)
    );
    INSERT INTO library_app.library_floors (id, library_id, floor_number, floor_name, seat_count)
    SELECT l.id || ':floor:1', l.id, 1, 'Ground floor', l.seat_count
    FROM library_app.libraries l
    ON CONFLICT (library_id, floor_number) DO NOTHING;
    CREATE TABLE IF NOT EXISTS library_app.library_floor_columns (
      id text PRIMARY KEY,
      floor_id text NOT NULL REFERENCES library_app.library_floors(id),
      library_id text NOT NULL REFERENCES library_app.libraries(id),
      column_number integer NOT NULL,
      column_name text NOT NULL,
      seat_count integer NOT NULL CHECK (seat_count >= 0),
      CONSTRAINT library_floor_columns_number_unique UNIQUE (floor_id, column_number)
    );
    CREATE INDEX IF NOT EXISTS library_floor_columns_library_idx
      ON library_app.library_floor_columns (library_id, floor_id);
    INSERT INTO library_app.library_floor_columns
      (id, floor_id, library_id, column_number, column_name, seat_count)
    SELECT f.id || ':column:1', f.id, f.library_id, 1, 'C1', f.seat_count
    FROM library_app.library_floors f
    WHERE f.seat_count > 0
    ON CONFLICT (floor_id, column_number) DO NOTHING;
    CREATE TABLE IF NOT EXISTS library_app.homepage_slide_requests (
      id text PRIMARY KEY,
      library_id text NOT NULL REFERENCES library_app.libraries(id),
      requested_by text NOT NULL REFERENCES library_app.users(id),
      title text NOT NULL,
      body text NOT NULL,
      image_url text,
      cta_label text NOT NULL DEFAULT 'Explore library',
      cta_url text NOT NULL DEFAULT '/libraries',
      status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
      is_published boolean NOT NULL DEFAULT false,
      review_note text,
      requested_at timestamptz NOT NULL DEFAULT now(),
      reviewed_at timestamptz,
      reviewed_by text REFERENCES library_app.users(id)
    );
    CREATE INDEX IF NOT EXISTS homepage_slide_requests_library_status_idx
      ON library_app.homepage_slide_requests (library_id, status, requested_at);
    CREATE INDEX IF NOT EXISTS homepage_slide_requests_public_idx
      ON library_app.homepage_slide_requests (is_published, status, reviewed_at);
    ALTER TABLE library_app.students ADD COLUMN IF NOT EXISTS date_of_birth date;
    ALTER TABLE library_app.students ADD COLUMN IF NOT EXISTS gender text;
    ALTER TABLE library_app.students ADD COLUMN IF NOT EXISTS address text;
    ALTER TABLE library_app.students ADD COLUMN IF NOT EXISTS guardian_name text;
    ALTER TABLE library_app.students ADD COLUMN IF NOT EXISTS guardian_relation text;
    ALTER TABLE library_app.students ADD COLUMN IF NOT EXISTS membership_valid_till date;
    ALTER TABLE library_app.fee_payments ADD COLUMN IF NOT EXISTS transaction_id text;
    ALTER TABLE library_app.fee_payments ADD COLUMN IF NOT EXISTS gateway_payment_id text;
    ALTER TABLE library_app.fee_payments ADD COLUMN IF NOT EXISTS valid_till date;
    ALTER TABLE library_app.fee_payments ADD COLUMN IF NOT EXISTS payment_method text NOT NULL DEFAULT 'manual';
    CREATE TABLE IF NOT EXISTS library_app.library_documents (
      id text PRIMARY KEY,
      library_id text NOT NULL REFERENCES library_app.libraries(id),
      title text NOT NULL,
      category text NOT NULL DEFAULT 'notes',
      original_name text NOT NULL,
      mime_type text NOT NULL,
      size_bytes integer NOT NULL CHECK (size_bytes > 0),
      storage text NOT NULL,
      object_key text NOT NULL,
      uploaded_by text NOT NULL REFERENCES library_app.users(id),
      created_at timestamptz NOT NULL DEFAULT now()
    );
    CREATE INDEX IF NOT EXISTS library_documents_library_created_idx
      ON library_app.library_documents (library_id, created_at);
    CREATE INDEX IF NOT EXISTS library_documents_library_category_idx
      ON library_app.library_documents (library_id, category);
    CREATE TABLE IF NOT EXISTS library_app.student_documents (
      id text PRIMARY KEY,
      student_id text NOT NULL REFERENCES library_app.students(id),
      kind text NOT NULL CHECK (kind IN ('aadhaar_front', 'aadhaar_back', 'photo')),
      original_name text NOT NULL,
      mime_type text NOT NULL,
      size_bytes integer NOT NULL CHECK (size_bytes > 0),
      storage text NOT NULL,
      object_key text NOT NULL,
      created_at timestamptz NOT NULL DEFAULT now()
    );
    CREATE INDEX IF NOT EXISTS student_documents_student_kind_idx
      ON library_app.student_documents (student_id, kind);
    CREATE TABLE IF NOT EXISTS library_app.registration_uploads (
      id text PRIMARY KEY,
      registration_id text NOT NULL,
      kind text NOT NULL CHECK (kind IN ('aadhaar_front', 'aadhaar_back', 'photo')),
      original_name text NOT NULL,
      mime_type text NOT NULL,
      size_bytes integer NOT NULL CHECK (size_bytes > 0),
      storage text NOT NULL,
      object_key text NOT NULL,
      consumed boolean NOT NULL DEFAULT false,
      created_at timestamptz NOT NULL DEFAULT now()
    );
    CREATE INDEX IF NOT EXISTS registration_uploads_registration_idx
      ON library_app.registration_uploads (registration_id, created_at);
    CREATE TABLE IF NOT EXISTS library_app.student_fee_orders (
      id text PRIMARY KEY,
      student_id text NOT NULL REFERENCES library_app.students(id),
      library_id text NOT NULL REFERENCES library_app.libraries(id),
      amount numeric(12, 2) NOT NULL CHECK (amount > 0),
      fee_month text NOT NULL,
      status text NOT NULL DEFAULT 'created',
      gateway_order_id text,
      gateway_payment_id text,
      transaction_id text,
      valid_till date,
      created_at timestamptz NOT NULL DEFAULT now(),
      paid_at timestamptz
    );
    CREATE INDEX IF NOT EXISTS student_fee_orders_student_idx
      ON library_app.student_fee_orders (student_id, created_at);
    CREATE TABLE IF NOT EXISTS library_app.login_activity (
      id text PRIMARY KEY,
      user_id text REFERENCES library_app.users(id) ON DELETE SET NULL,
      library_id text REFERENCES library_app.libraries(id) ON DELETE SET NULL,
      user_name text NOT NULL,
      role text NOT NULL CHECK (role IN ('super_admin', 'library_admin', 'student')),
      login_identifier text,
      logged_at timestamptz NOT NULL DEFAULT now(),
      ip_address text,
      user_agent text
    );
    CREATE INDEX IF NOT EXISTS login_activity_library_logged_idx
      ON library_app.login_activity (library_id, logged_at DESC);
    CREATE INDEX IF NOT EXISTS login_activity_logged_idx
      ON library_app.login_activity (logged_at DESC);
  `).simple();

  await sql.unsafe(`
    DO $$
    DECLARE
      existing_def text;
    BEGIN
      IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'students_floor_number_positive'
          AND conrelid = 'library_app.students'::regclass
      ) THEN
        ALTER TABLE library_app.students
          ADD CONSTRAINT students_floor_number_positive CHECK (floor_number > 0);
      END IF;

      SELECT pg_get_constraintdef(oid) INTO existing_def
      FROM pg_constraint
      WHERE conname = 'students_approved_seat_no_overlap'
        AND conrelid = 'library_app.students'::regclass;

      IF existing_def IS NULL OR existing_def NOT LIKE '%floor_number%' THEN
        ALTER TABLE library_app.students DROP CONSTRAINT IF EXISTS students_approved_seat_no_overlap;
        ALTER TABLE library_app.students
          ADD CONSTRAINT students_approved_seat_no_overlap
          EXCLUDE USING gist (
            library_id WITH =,
            floor_number WITH =,
            seat_number WITH =,
            seat_slot_range WITH &&
          ) WHERE (seat_number IS NOT NULL AND status = 'approved');
      END IF;
    END $$;
  `).simple();

  async function ensureInitialPlatformAccount() {
    const [{ count }] = await sql`select count(*)::int as count from library_app.users where role = 'super_admin'`;
    if (count > 0) {
      console.log('Platform account already present; existing credentials preserved.');
      return;
    }

    const envValue = (...names) => {
      for (const name of names) {
        const value = process.env[name]?.trim();
        if (value) return value;
      }
      return '';
    };
    const emails = ['ADMIN_EMAILS', 'ADMIN_EMAIL', 'SUPERADMIN_EMAIL', 'SUPER_ADMIN_EMAIL']
      .flatMap((name) => (process.env[name] ?? '').split(','))
      .map((value) => value.trim().toLowerCase())
      .filter((value) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value));
    const email = emails[0] ?? '';
    const configuredUsername = envValue('SUPERADMIN_USERNAME', 'SUPER_ADMIN_USERNAME', 'ADMIN_USERNAME');
    const configuredPassword = envValue('SUPERADMIN_PASSWORD', 'SUPER_ADMIN_PASSWORD', 'ADMIN_PASSWORD');
    const providedPassword = configuredPassword.length >= 8 ? configuredPassword : '';
    if (configuredPassword && !providedPassword) {
      console.warn('Configured platform password is shorter than 8 characters and was ignored.');
    }
    const generatedPassword = !providedPassword;
    const password = providedPassword || randomBytes(12).toString('base64url');
    const username = (configuredUsername || (email ? '' : 'superadmin')).toLowerCase();

    let existing = null;
    if (email) {
      [existing] = await sql`select id from library_app.users where lower(email) = ${email} limit 1`;
    }
    if (!existing && username) {
      [existing] = await sql`select id from library_app.users where lower(username) = ${username} limit 1`;
    }
    if (existing) {
      // Never rewrite an existing user's credentials or role during bootstrap.
      console.warn('Initial platform account was not created because the configured email or username already belongs to an existing account. Existing account left unchanged.');
      return;
    }

    const hash = await bcrypt.hash(password, 12);
    await sql`
      insert into library_app.users (id, role, name, username, mobile, password_hash, active, email, password_reset_required)
      values (${randomUUID()}, 'super_admin', 'Platform Team', ${username || null}, null, ${hash}, true, ${email || null}, ${generatedPassword})
    `;

    const label = email || username;
    if (generatedPassword) {
      console.log(`Initial platform account created for ${label}. Temporary password: ${password} (shown only on this startup; a new password is required at first sign-in).`);
    } else {
      console.log(`Initial platform account created for ${label} using the configured platform password.`);
    }
  }

  await ensureInitialPlatformAccount();
  console.log('Database bootstrap complete.');
} catch (error) {
  console.error('Database bootstrap failed:', error);
  process.exitCode = 1;
} finally {
  await sql.end({ timeout: 5 });
}
