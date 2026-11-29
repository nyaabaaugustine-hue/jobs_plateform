CREATE TABLE "site_contacts" (
	"key" text PRIMARY KEY NOT NULL,
	"email" text,
	"whatsapp_number" text,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
INSERT INTO "site_contacts" ("key", "email", "whatsapp_number") VALUES ('salary_transparency', 'careers@chapelhill.com.gh', '+233 24 000 0000') ON CONFLICT ("key") DO NOTHING;--> statement-breakpoint
ALTER TABLE "companies" ADD COLUMN "contact_email" text;--> statement-breakpoint
ALTER TABLE "companies" ADD COLUMN "whatsapp_number" text;