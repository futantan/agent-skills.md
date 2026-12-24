import { db } from "@/db";
import { reposTable, skillsTable } from "@/db/schema";
import { respelledSkillId } from "@/lib/skill-seo";
import { and, eq, isNull, ne, sql } from "drizzle-orm";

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

// The skills an owner publishes in other repositories than the given one, and
// that are still there.
async function fetchOwnerSkillsElsewhere(repoOwner: string, repoUrl: string) {
  return db
    .select({
      id: skillsTable.id,
      name: skillsTable.name,
      indexable: skillsTable.indexable,
    })
    .from(skillsTable)
    .innerJoin(reposTable, eq(reposTable.id, skillsTable.repoId))
    .where(
      and(
        // GitHub owners differ in letter case between repository ids.
        sql`lower(${reposTable.owner}) = ${repoOwner.toLowerCase()}`,
        ne(reposTable.url, repoUrl),
        isNull(skillsTable.goneAt)
      )
    );
}

// Where a skill removed from its repository has gone: the id of the living
// skill of the same name that its owner publishes in another repository, an
// indexable one first; null when none or several fit. An owner who moves a
// skill keeps its name. An indexable page has not moved: it stays where its
// readers find it.
export async function findMovedSkillId(skill: {
  name: string;
  goneAt: Date | null;
  indexable: boolean;
  repoOwner: string | null;
  repoUrl: string | null;
}) {
  if (!skill.goneAt || skill.indexable || !skill.repoOwner || !skill.repoUrl) {
    return null;
  }
  return respelledSkillId(
    skill.name,
    await fetchOwnerSkillsElsewhere(skill.repoOwner, skill.repoUrl)
  );
}
