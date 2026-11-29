DROP INDEX "applications_applicant_idx";--> statement-breakpoint
DROP INDEX "saved_jobs_user_idx";--> statement-breakpoint
CREATE INDEX "applications_applicant_applied_idx" ON "applications" USING btree ("applicant_id","applied_at");--> statement-breakpoint
CREATE INDEX "applications_company_applied_idx" ON "applications" USING btree ("company_id","applied_at");--> statement-breakpoint
CREATE INDEX "blog_posts_author_idx" ON "blog_posts" USING btree ("author_id");--> statement-breakpoint
CREATE INDEX "job_views_user_idx" ON "job_views" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "jobs_employer_idx" ON "jobs" USING btree ("employer_id");--> statement-breakpoint
CREATE INDEX "messages_application_idx" ON "messages" USING btree ("application_id");--> statement-breakpoint
CREATE INDEX "reviews_user_idx" ON "reviews" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "saved_jobs_user_created_idx" ON "saved_jobs" USING btree ("user_id","created_at");--> statement-breakpoint
CREATE INDEX "saved_jobs_job_idx" ON "saved_jobs" USING btree ("job_id");--> statement-breakpoint
CREATE INDEX "support_tickets_user_idx" ON "support_tickets" USING btree ("user_id");