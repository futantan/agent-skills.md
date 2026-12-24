CREATE INDEX IF NOT EXISTS "skills_canonical_skill_id_idx" ON "skills" USING btree ("canonicalSkillId") WHERE "canonicalSkillId" is not null;--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "skills_lower_name_idx" ON "skills" USING btree (lower("name"));--> statement-breakpoint
ALTER TABLE "skills" SET (autovacuum_vacuum_scale_factor = 0.05);