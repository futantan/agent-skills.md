import { db } from "@/db";
import { reposTable, skillsTable } from "@/db/schema";
import { oneLine } from "@/lib/collections";
import { and, gte, inArray, sql } from "drizzle-orm";
import { unstable_cache } from "next/cache";

export const NEW_REPOS_PATH = "/skills/new";
export const NEW_REPOS_DAYS = 60;
export const NEW_REPOS_MIN_STARS = 100;

const NEW_REPOS_REVALIDATE_SECONDS = 3600;
const DAY_MS = 86_400_000;

type NewSkill = {
  id: string;
  name: string;
  description: string;
  indexable: boolean;
  bodyLength: number;
};

// The skill a repository is known for: a page that is indexed before one that
// is not, then the one named like the repository, then the longest SKILL.md.
function leadSkill(repoName: string, skills: NewSkill[]) {
  const isNamesake = ({ name }: NewSkill) =>
    name.toLowerCase() === repoName.toLowerCase();
  return skills.toSorted(
    (left, right) =>
      Number(right.indexable) - Number(left.indexable) ||
      Number(isNamesake(right)) - Number(isNamesake(left)) ||
      right.bodyLength - left.bodyLength ||
      left.name.localeCompare(right.name)
  )[0];
}

// Repositories created on GitHub in the last 60 days that `pnpm radar --add`
// listed, the ones gaining stars fastest first. Only the radar sets
// githubCreatedAt. Dates are strings, because unstable_cache stores JSON.
export const fetchNewRepos = unstable_cache(
  async () => {
    const repos = await db
      .select({
        id: reposTable.id,
        name: reposTable.name,
        avatarUrl: reposTable.ownerAvatarUrl,
        stars: reposTable.stars,
        githubCreatedAt: reposTable.githubCreatedAt,
        createdAt: reposTable.createdAt,
        updatedAt: reposTable.updatedAt,
      })
      .from(reposTable)
      .where(
        and(
          gte(
            reposTable.githubCreatedAt,
            new Date(Date.now() - NEW_REPOS_DAYS * DAY_MS)
          ),
          gte(reposTable.stars, NEW_REPOS_MIN_STARS)
        )
      );
    if (repos.length === 0) {
      return [];
    }
    const skills = await db
      .select({
        repoId: skillsTable.repoId,
        id: skillsTable.id,
        name: skillsTable.name,
        description: skillsTable.description,
        indexable: skillsTable.indexable,
        bodyLength: sql<number>`coalesce(length(${skillsTable.body}), 0)`,
      })
      .from(skillsTable)
      .where(
        inArray(
          skillsTable.repoId,
          repos.map(({ id }) => id)
        )
      );

    return repos
      .flatMap(({ githubCreatedAt, ...repo }) => {
        const own = skills.filter(({ repoId }) => repoId === repo.id);
        if (!githubCreatedAt || own.length === 0) {
          return [];
        }
        const lead = leadSkill(repo.name, own);
        // Stars are as old as the last sync, which sets updatedAt.
        const days =
          (repo.updatedAt.getTime() - githubCreatedAt.getTime()) / DAY_MS;
        return [
          {
            id: repo.id,
            avatarUrl: repo.avatarUrl,
            stars: repo.stars,
            starsPerDay: Math.round(repo.stars / Math.max(1, days)),
            createdOnGitHub: githubCreatedAt.toISOString(),
            addedHere: repo.createdAt.toISOString(),
            skillCount: own.length,
            lead: {
              id: lead.id,
              name: lead.name,
              description: oneLine(lead.description),
              indexable: lead.indexable,
            },
            // The lead first, as its description stands above them.
            skills: own
              .filter(({ indexable }) => indexable)
              .map(({ id, name }) => ({ id, name }))
              .sort(
                (left, right) =>
                  Number(right.id === lead.id) - Number(left.id === lead.id) ||
                  left.name.localeCompare(right.name)
              ),
          },
        ];
      })
      .sort(
        (left, right) =>
          right.starsPerDay - left.starsPerDay ||
          left.id.localeCompare(right.id)
      );
  },
  ["new-repos"],
  { revalidate: NEW_REPOS_REVALIDATE_SECONDS }
);

export type NewRepo = Awaited<ReturnType<typeof fetchNewRepos>>[number];

// The Monday, in UTC, of the week a repository was created in.
function weekOf(date: string) {
  const day = new Date(date);
  const sinceMonday = (day.getUTCDay() + 6) % 7;
  return new Date(
    Date.UTC(
      day.getUTCFullYear(),
      day.getUTCMonth(),
      day.getUTCDate() - sinceMonday
    )
  ).toISOString();
}

// Newest week first; inside a week the order is kept.
export function groupByWeek(repos: NewRepo[]) {
  const weeks = new Map<string, NewRepo[]>();
  for (const repo of repos) {
    const week = weekOf(repo.createdOnGitHub);
    weeks.set(week, [...(weeks.get(week) ?? []), repo]);
  }
  return [...weeks]
    .map(([monday, items]) => ({ monday, repos: items }))
    .sort((left, right) => (left.monday < right.monday ? 1 : -1));
}

// For the home page: the lead skill of each repository listed here in the last
// seven days.
export async function fetchNewSkillsThisWeek(limit: number) {
  const weekAgo = new Date(Date.now() - 7 * DAY_MS).toISOString();
  return (await fetchNewRepos())
    .filter(({ addedHere, lead }) => addedHere >= weekAgo && lead.indexable)
    .slice(0, limit);
}
