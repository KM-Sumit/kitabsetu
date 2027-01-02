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
