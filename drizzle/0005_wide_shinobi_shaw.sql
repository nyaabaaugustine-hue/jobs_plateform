CREATE TYPE "public"."inquiry_channel" AS ENUM('email', 'whatsapp');--> statement-breakpoint
CREATE TABLE "candidate_resumes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"name" text NOT NULL,
	"storage_key" text NOT NULL,
	"content_type" text,
	"size" integer,
	"is_default" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "job_inquiries" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"candidate_id" uuid NOT NULL,
	"job_id" uuid NOT NULL,
	"company_id" uuid NOT NULL,
	"channel" "inquiry_channel" NOT NULL,
	"note" text,
	"read_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "applications" ADD COLUMN "resume_key" text;--> statement-breakpoint
ALTER TABLE "applications" ADD COLUMN "resume_name" text;--> statement-breakpoint
ALTER TABLE "applications" ADD COLUMN "profile_snapshot" jsonb;--> statement-breakpoint
ALTER TABLE "candidate_resumes" ADD CONSTRAINT "candidate_resumes_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "job_inquiries" ADD CONSTRAINT "job_inquiries_candidate_id_users_id_fk" FOREIGN KEY ("candidate_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "job_inquiries" ADD CONSTRAINT "job_inquiries_job_id_jobs_id_fk" FOREIGN KEY ("job_id") REFERENCES "public"."jobs"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "job_inquiries" ADD CONSTRAINT "job_inquiries_company_id_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "candidate_resumes_user_idx" ON "candidate_resumes" USING btree ("user_id","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "candidate_resumes_storage_key_unique" ON "candidate_resumes" USING btree ("storage_key");--> statement-breakpoint
CREATE INDEX "job_inquiries_candidate_created_idx" ON "job_inquiries" USING btree ("candidate_id","created_at");--> statement-breakpoint
CREATE INDEX "job_inquiries_company_created_idx" ON "job_inquiries" USING btree ("company_id","created_at");--> statement-breakpoint
CREATE INDEX "job_inquiries_job_created_idx" ON "job_inquiries" USING btree ("job_id","created_at");