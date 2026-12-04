DROP INDEX "users_role_idx";--> statement-breakpoint
CREATE INDEX "companies_rating_idx" ON "companies" USING btree ("rating");--> statement-breakpoint
CREATE INDEX "users_role_created_idx" ON "users" USING btree ("role","created_at");