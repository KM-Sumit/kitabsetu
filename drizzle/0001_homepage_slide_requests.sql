CREATE TABLE IF NOT EXISTS "library_app"."homepage_slide_requests" (
	"id" text PRIMARY KEY NOT NULL,
	"library_id" text NOT NULL REFERENCES "library_app"."libraries"("id"),
	"requested_by" text NOT NULL REFERENCES "library_app"."users"("id"),
	"title" text NOT NULL,
	"body" text NOT NULL,
	"image_url" text,
	"cta_label" text DEFAULT 'Explore library' NOT NULL,
	"cta_url" text DEFAULT '/libraries' NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL CHECK ("status" IN ('pending', 'approved', 'rejected')),
	"is_published" boolean DEFAULT false NOT NULL,
	"review_note" text,
	"requested_at" timestamp with time zone DEFAULT now() NOT NULL,
	"reviewed_at" timestamp with time zone,
	"reviewed_by" text REFERENCES "library_app"."users"("id")
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "homepage_slide_requests_library_status_idx" ON "library_app"."homepage_slide_requests" USING btree ("library_id", "status", "requested_at");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "homepage_slide_requests_public_idx" ON "library_app"."homepage_slide_requests" USING btree ("is_published", "status", "reviewed_at");
