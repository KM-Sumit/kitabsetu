CREATE TABLE "library_app"."library_floor_columns" (
	"id" text PRIMARY KEY NOT NULL,
	"floor_id" text NOT NULL,
	"library_id" text NOT NULL,
	"column_number" integer NOT NULL,
	"column_name" text NOT NULL,
	"seat_count" integer NOT NULL
);
--> statement-breakpoint
ALTER TABLE "library_app"."users" ADD COLUMN IF NOT EXISTS "temporary_password_encrypted" text;--> statement-breakpoint
ALTER TABLE "library_app"."library_floor_columns" ADD CONSTRAINT "library_floor_columns_floor_id_library_floors_id_fk" FOREIGN KEY ("floor_id") REFERENCES "library_app"."library_floors"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "library_app"."library_floor_columns" ADD CONSTRAINT "library_floor_columns_library_id_libraries_id_fk" FOREIGN KEY ("library_id") REFERENCES "library_app"."libraries"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "library_floor_columns_number_unique" ON "library_app"."library_floor_columns" USING btree ("floor_id","column_number");--> statement-breakpoint
CREATE INDEX "library_floor_columns_library_idx" ON "library_app"."library_floor_columns" USING btree ("library_id","floor_id");
--> statement-breakpoint
INSERT INTO "library_app"."library_floor_columns" ("id", "floor_id", "library_id", "column_number", "column_name", "seat_count")
SELECT f."id" || ':column:1', f."id", f."library_id", 1, 'C1', f."seat_count"
FROM "library_app"."library_floors" AS f
WHERE f."seat_count" > 0
ON CONFLICT ("floor_id", "column_number") DO NOTHING;
