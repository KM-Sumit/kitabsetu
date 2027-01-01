-- KitabSetu mobile student app: profile, documents, registration uploads and online fee orders.
-- Additive only: existing student, user and payment rows are preserved.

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
