import { db } from "@/db";
import { reposTable, skillsTable } from "@/db/schema";
import { getAuthorSlug } from "@/lib/author-utils";
import { forgetRepoTree, repoFilesCacheTag } from "@/lib/github-files";
import { skillsToRemove } from "@/lib/skill-sync";
import { fetchSkillsFromRepo, parseGitHubRepo } from "@/lib/skills-parser";
import { and, eq, inArray, sql } from "drizzle-orm";
import { revalidateTag } from "next/cache";

type GitHubRepoInfo = {
  html_url?: string;
  stargazers_count?: number;
  forks_count?: number;
  license?: { spdx_id?: string; name?: string } | null;
  owner?: { login?: string; html_url?: string; avatar_url?: string } | null;
};

export async function submitRepo(repoInput: string, token?: string) {
  const parsed = parseGitHubRepo(repoInput);
  if (!parsed) {
    throw new Error("Invalid GitHub repository URL.");
  }

  const [existingRepo] = await db
    .select({ id: reposTable.id })
    .from(reposTable)
    .where(
      and(eq(reposTable.owner, parsed.owner), eq(reposTable.name, parsed.repo))
    )
    .limit(1);

  // Continue to fetch skills even if repo exists, to update them

  const headers = token ? { Authorization: `Bearer ${token}` } : undefined;
  const repoId = `${parsed.owner}/${parsed.repo}`;
  const fallbackUrl = `https://github.com/${parsed.owner}/${parsed.repo}`;

  let repoInfo: GitHubRepoInfo | null = null;
  try {
    const response = await fetch(
      `https://api.github.com/repos/${parsed.owner}/${parsed.repo}`,
      { headers }
    );
    if (response.ok) {
      repoInfo = (await response.json()) as GitHubRepoInfo;
    }
  } catch {
    repoInfo = null;
  }

  const skillDiscoveryPaths = [
    "",
    "skills",
    "skills/.curated",
    "skills/.experimental",
    "skills/.system",
    ".agents/skills",
    ".agent/skills",
    ".augment/rules",
    ".claude/skills",
    ".cline/skills",
    ".codebuddy/skills",
    ".codex/skills",
    ".commandcode/skills",
    ".continue/skills",
    ".crush/skills",
    ".cursor/skills",
    ".factory/skills",
    ".gemini/skills",
    ".github/skills",
    ".goose/skills",
    ".junie/skills",
    ".iflow/skills",
    ".kilocode/skills",
    ".kiro/skills",
    ".kode/skills",
    ".mcpjam/skills",
    ".vibe/skills",
    ".mux/skills",
    ".opencode/skills",
    ".openclaude/skills",
    ".openhands/skills",
    ".pi/skills",
    ".qoder/skills",
    ".qwen/skills",
    ".roo/skills",
    ".trae/skills",
    ".windsurf/skills",
    ".zencoder/skills",
    ".neovate/skills",
    ".pochi/skills",
    ".adal/skills",
  ];

  const hasExplicitPath = parsed.skillsPath !== undefined;
  type SkillsFetchResult = Awaited<ReturnType<typeof fetchSkillsFromRepo>> & {
    missingPath?: boolean;
  };

  const tryFetchSkills = async (
    skillsPath: string | undefined,
    allowFailure: boolean
  ): Promise<SkillsFetchResult> => {
    try {
      return await fetchSkillsFromRepo(repoInput, {
        token,
        skillsPath,
      });
    } catch (error) {
      console.error("submitRepo skills fetch failed", {
        repoId,
        skillsPath,
        error,
      });
      const message = error instanceof Error ? error.message : String(error);
      if (!/\b404\b/.test(message)) {
        if (!allowFailure) {
          throw error;
        }
        throw error;
      }
      if (!allowFailure) {
        console.warn(
          "Explicit skills path missing; falling back to discovery.",
          {
            repoId,
            skillsPath,
          }
        );
      }
      return {
        skills: [],
        skillsPath: skillsPath ?? "",
        missingPath: true,
      };
    }
  };

  let skillsResult = await tryFetchSkills(
    hasExplicitPath ? parsed.skillsPath : "",
    !hasExplicitPath
  );

  const allowDiscoveryFallback =
    !hasExplicitPath || skillsResult.missingPath === true;

  if (allowDiscoveryFallback && skillsResult.skills.length === 0) {
    for (const skillsPath of skillDiscoveryPaths) {
      if (skillsPath === skillsResult.skillsPath) {
        continue;
      }
      skillsResult = await tryFetchSkills(skillsPath, true);
      if (skillsResult.skills.length > 0) {
        break;
      }
    }
  }

  const { skills, skillsPath } = skillsResult;
  const uniqueSkills = new Map<string, (typeof skills)[number]>();
  for (const skill of skills) {
    if (uniqueSkills.has(skill.id)) {
      console.warn("Duplicate skill id detected, skipping.", {
        id: skill.id,
        repoId,
      });
      continue;
    }
    uniqueSkills.set(skill.id, skill);
  }

  let skillsKept = 0;
  await db.transaction(async (tx) => {
    const repoValues = {
      id: repoId,
      owner: parsed.owner,
      name: parsed.repo,
      skillsPath,
      url: repoInfo?.html_url ?? fallbackUrl,
      license: repoInfo?.license?.spdx_id ?? repoInfo?.license?.name ?? null,
      stars: repoInfo?.stargazers_count ?? 0,
      forks: repoInfo?.forks_count ?? 0,
      ownerName: repoInfo?.owner?.login ?? parsed.owner,
      ownerUrl:
        repoInfo?.owner?.html_url ?? `https://github.com/${parsed.owner}`,
      ownerAvatarUrl: repoInfo?.owner?.avatar_url ?? null,
      lastParsedAt: new Date(),
      updatedAt: new Date(),
    };
    const repoUpdate = {
      skillsPath: repoValues.skillsPath,
      url: repoValues.url,
      license: repoValues.license,
      stars: repoValues.stars,
      forks: repoValues.forks,
      ownerName: repoValues.ownerName,
      ownerUrl: repoValues.ownerUrl,
      ownerAvatarUrl: repoValues.ownerAvatarUrl,
      lastParsedAt: repoValues.lastParsedAt,
      updatedAt: repoValues.updatedAt,
    };

    await tx
      .insert(reposTable)
      .values(repoValues)
      .onConflictDoUpdate({
        target: [reposTable.owner, reposTable.name],
        set: repoUpdate,
      });

    if (uniqueSkills.size) {
      // Read before the upsert, so new skills do not count as stored.
      const storedSkillIds = (
        await tx
          .select({ id: skillsTable.id })
          .from(skillsTable)
          .where(eq(skillsTable.repoId, repoId))
      ).map(({ id }) => id);
      const skillValues = Array.from(uniqueSkills.values()).map((skill) => ({
        id: skill.id,
        repoId,
        name: skill.name,
        description: skill.description,
        category: skill.category,
        tags: skill.tags,
        authorName: skill.author?.name,
        authorUrl: skill.author?.url,
        authorAvatarUrl: skill.author?.avatarUrl,
        // Compute and store normalized author slug for indexed lookups
        authorSlug: getAuthorSlug({
          name: skill.author?.name,
          url: skill.author?.url,
          avatarUrl: skill.author?.avatarUrl,
        }),
        updatedAt: new Date(),
      }));

      await tx
        .insert(skillsTable)
        .values(skillValues)
        .onConflictDoUpdate({
          target: [skillsTable.id],
          set: {
            repoId: sql`excluded."repoId"`,
            name: sql`excluded."name"`,
            description: sql`excluded."description"`,
            category: sql`excluded."category"`,
            tags: sql`excluded."tags"`,
            authorName: sql`excluded."authorName"`,
            authorUrl: sql`excluded."authorUrl"`,
            authorAvatarUrl: sql`excluded."authorAvatarUrl"`,
            authorSlug: sql`excluded."authorSlug"`,
            updatedAt: new Date(),
          },
        });

      const { remove, kept } = skillsToRemove(
        storedSkillIds,
        skillValues.map((skill) => skill.id)
      );
      if (kept.length > 0) {
        console.warn("Sync lost most of a repository; its skills stay.", {
          repoId,
          skillsPath,
          found: skillValues.length,
          kept: kept.length,
        });
        skillsKept = kept.length;
      }
      if (remove.length > 0) {
        await tx
          .delete(skillsTable)
          .where(
            and(eq(skillsTable.repoId, repoId), inArray(skillsTable.id, remove))
          );
      }
    }
  });

  // A refreshed listing should not keep serving cached repository files.
  // Expire only mutable repo data; blob SHAs are immutable.
  forgetRepoTree(parsed.owner, parsed.repo);
  revalidateTag(repoFilesCacheTag(parsed.owner, parsed.repo), { expire: 0 });

  return {
    repoId,
    skillsAdded: skills.length,
    // Stored skills the sync did not find and did not dare to delete.
    skillsKept,
    alreadyExists: !!existingRepo,
  };
}
