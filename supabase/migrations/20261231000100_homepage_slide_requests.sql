BEGIN;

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

COMMIT;
