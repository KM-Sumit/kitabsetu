BEGIN;

ALTER TABLE library_app.users
  ADD COLUMN IF NOT EXISTS temporary_password_encrypted text;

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
FROM library_app.library_floors AS f
WHERE f.seat_count > 0
ON CONFLICT (floor_id, column_number) DO NOTHING;

COMMIT;
