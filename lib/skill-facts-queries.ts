import { db } from "@/db";
import { skillsTable } from "@/db/schema";
import { eq } from "drizzle-orm";

// When the stored SKILL.md was fetched from GitHub: the facts on a skill page
// describe the file as of that day. The page's own query does not carry it.
// The column is also set by a fetch that found no file, so it only means
// something next to a stored body.
export async function fetchBodyFetchedAt(skillId: string) {
  const [row] = await db
    .select({ bodyFetchedAt: skillsTable.bodyFetchedAt })
    .from(skillsTable)
    .where(eq(skillsTable.id, skillId))
    .limit(1);
  return row?.bodyFetchedAt ?? null;
}
