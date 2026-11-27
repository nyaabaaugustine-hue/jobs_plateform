ALTER TABLE "users" ADD COLUMN "auth_id" text;--> statement-breakpoint
CREATE UNIQUE INDEX "users_auth_id_unique" ON "users" USING btree ("auth_id");--> statement-breakpoint
UPDATE "users" SET "auth_id" = "firebase_uid" WHERE "firebase_uid" IS NOT NULL;--> statement-breakpoint
ALTER TABLE "users" DROP COLUMN "firebase_uid";--> statement-breakpoint
