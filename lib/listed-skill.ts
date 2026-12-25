import { skillsTable } from "@/db/schema";
import { sql } from "drizzle-orm";

// What the pages and counts of a repository, an author or a name hold: the
// skills still in their repository, and the removed ones that stay indexable
// because readers still reach them.
export const isListedSkill = sql`(${skillsTable.goneAt} is null or ${skillsTable.indexable})`;
