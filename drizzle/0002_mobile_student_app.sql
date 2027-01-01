CREATE TABLE "library_app"."library_documents" (
	"id" text PRIMARY KEY NOT NULL,
	"library_id" text NOT NULL,
	"title" text NOT NULL,
	"category" text DEFAULT 'notes' NOT NULL,
	"original_name" text NOT NULL,
	"mime_type" text NOT NULL,
	"size_bytes" integer NOT NULL,
	"storage" text NOT NULL,
	"object_key" text NOT NULL,
	"uploaded_by" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "library_app"."registration_uploads" (
	"id" text PRIMARY KEY NOT NULL,
	"registration_id" text NOT NULL,
	"kind" text NOT NULL,
	"original_name" text NOT NULL,
	"mime_type" text NOT NULL,
	"size_bytes" integer NOT NULL,
	"storage" text NOT NULL,
	"object_key" text NOT NULL,
	"consumed" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "library_app"."student_documents" (
	"id" text PRIMARY KEY NOT NULL,
	"student_id" text NOT NULL,
	"kind" text NOT NULL,
	"original_name" text NOT NULL,
	"mime_type" text NOT NULL,
	"size_bytes" integer NOT NULL,
	"storage" text NOT NULL,
	"object_key" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "library_app"."student_fee_orders" (
	"id" text PRIMARY KEY NOT NULL,
	"student_id" text NOT NULL,
	"library_id" text NOT NULL,
	"amount" numeric(12, 2) NOT NULL,
	"fee_month" text NOT NULL,
	"status" text DEFAULT 'created' NOT NULL,
	"gateway_order_id" text,
	"gateway_payment_id" text,
	"transaction_id" text,
	"valid_till" date,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"paid_at" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "library_app"."refresh_tokens" ALTER COLUMN "expires_at" SET DATA TYPE bigint;--> statement-breakpoint
ALTER TABLE "library_app"."fee_payments" ADD COLUMN "transaction_id" text;--> statement-breakpoint
ALTER TABLE "library_app"."fee_payments" ADD COLUMN "gateway_payment_id" text;--> statement-breakpoint
ALTER TABLE "library_app"."fee_payments" ADD COLUMN "valid_till" date;--> statement-breakpoint
ALTER TABLE "library_app"."fee_payments" ADD COLUMN "payment_method" text DEFAULT 'manual' NOT NULL;--> statement-breakpoint
ALTER TABLE "library_app"."students" ADD COLUMN "date_of_birth" date;--> statement-breakpoint
ALTER TABLE "library_app"."students" ADD COLUMN "gender" text;--> statement-breakpoint
ALTER TABLE "library_app"."students" ADD COLUMN "address" text;--> statement-breakpoint
ALTER TABLE "library_app"."students" ADD COLUMN "guardian_name" text;--> statement-breakpoint
ALTER TABLE "library_app"."students" ADD COLUMN "guardian_relation" text;--> statement-breakpoint
ALTER TABLE "library_app"."students" ADD COLUMN "membership_valid_till" date;--> statement-breakpoint
ALTER TABLE "library_app"."library_documents" ADD CONSTRAINT "library_documents_library_id_libraries_id_fk" FOREIGN KEY ("library_id") REFERENCES "library_app"."libraries"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "library_app"."library_documents" ADD CONSTRAINT "library_documents_uploaded_by_users_id_fk" FOREIGN KEY ("uploaded_by") REFERENCES "library_app"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "library_app"."student_documents" ADD CONSTRAINT "student_documents_student_id_students_id_fk" FOREIGN KEY ("student_id") REFERENCES "library_app"."students"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "library_app"."student_fee_orders" ADD CONSTRAINT "student_fee_orders_student_id_students_id_fk" FOREIGN KEY ("student_id") REFERENCES "library_app"."students"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "library_app"."student_fee_orders" ADD CONSTRAINT "student_fee_orders_library_id_libraries_id_fk" FOREIGN KEY ("library_id") REFERENCES "library_app"."libraries"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "library_documents_library_created_idx" ON "library_app"."library_documents" USING btree ("library_id","created_at");--> statement-breakpoint
CREATE INDEX "library_documents_library_category_idx" ON "library_app"."library_documents" USING btree ("library_id","category");--> statement-breakpoint
CREATE INDEX "registration_uploads_registration_idx" ON "library_app"."registration_uploads" USING btree ("registration_id","created_at");--> statement-breakpoint
CREATE INDEX "student_documents_student_kind_idx" ON "library_app"."student_documents" USING btree ("student_id","kind");--> statement-breakpoint
CREATE INDEX "student_fee_orders_student_idx" ON "library_app"."student_fee_orders" USING btree ("student_id","created_at");