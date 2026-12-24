import type { RepoTreeEntry } from "@/lib/github-files";

export function parseSkillId(rawId: string) {
  const decoded = decodeURIComponent(rawId);
  const normalized = decoded.replace(/^\/?skills\//, "");
  const parts = normalized.split("/").filter(Boolean);
  if (parts.length < 3) {
    return null;
  }
  const owner = parts[0];
  const repo = parts[1];
  const skillDir = parts.slice(2).join("/");
  return { owner, repo, skillDir };
}

export function resolveSkillsPath(input?: string | null) {
  if (input === undefined || input === null) {
    return "skills";
  }
  const trimmed = input.trim();
  if (trimmed === "") {
    return "";
  }
  if (trimmed === "/" || trimmed === ".") {
    return "";
  }
  return trimmed.replace(/^\/+/, "").replace(/\/+$/, "");
}

export function joinSkillsPath(basePath: string, skillDir: string) {
  if (!basePath) {
    return skillDir;
  }
  if (!skillDir) {
    return basePath;
  }
  return `${basePath}/${skillDir}`;
}

export function resolveSkillPrefixFromTree({
  entries,
  basePath,
  skillDir,
  bodyPath,
}: {
  entries: RepoTreeEntry[];
  basePath: string;
  skillDir: string;
  bodyPath?: string | null;
}) {
  const storedPrefix = skillFolderFromBodyPath(bodyPath);
  if (storedPrefix !== null && hasSkillFile(entries, storedPrefix)) {
    return storedPrefix;
  }

  const preferredPrefix = joinSkillsPath(basePath, skillDir);
  if (hasSkillDirectory(entries, preferredPrefix)) {
    return preferredPrefix;
  }

  const candidates = findSkillDirectoryCandidates(entries, skillDir);
  if (!candidates.length) {
    return preferredPrefix;
  }

  const ranked = candidates
    .map((candidate) => ({
      candidate,
      score: scoreCandidate(candidate, { basePath, skillDir }),
    }))
    .sort(
      (left, right) =>
        right.score - left.score ||
        left.candidate.length - right.candidate.length ||
        left.candidate.localeCompare(right.candidate)
    );

  return ranked[0].candidate;
}

// `skillName` is the frontmatter name, which is usually but not always the
// directory name. Returns null when no such SKILL.md exists in the tree.
export function resolveSkillFilePath({
  entries,
  basePath,
  skillName,
}: {
  entries: RepoTreeEntry[];
  basePath: string;
  skillName: string;
}) {
  const unnamespaced = skillName.slice(skillName.lastIndexOf(":") + 1);
  for (const skillDir of new Set([skillName, unnamespaced])) {
    const prefix = resolveSkillPrefixFromTree({ entries, basePath, skillDir });
    const path = `${prefix}/SKILL.md`;
    if (entries.some((entry) => entry.type === "blob" && entry.path === path)) {
      return path;
    }
  }
  return null;
}

export function slugifySkillName(name: string) {
  return name
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-|-$/g, "");
}

// For skills named by display name, whose folder is the slug of that name, and
// for repos holding one skill. The caller checks the file's frontmatter name.
export function findSkillFileBySlug(entries: RepoTreeEntry[], name: string) {
  const skillFiles = entries.filter(
    ({ path, type }) =>
      type === "blob" && (path === "SKILL.md" || path.endsWith("/SKILL.md"))
  );
  if (skillFiles.length === 1) {
    return skillFiles[0].path;
  }
  const slug = slugifySkillName(name);
  const matches = skillFiles.filter(
    ({ path }) => path.split("/").at(-2)?.toLowerCase() === slug
  );
  return matches.length === 1 ? matches[0].path : null;
}

export function isPathInsideSkillFolder(path: string, prefix: string) {
  const normalizedPath = path.replace(/^\/+/, "");
  if (!normalizedPath) {
    return false;
  }
  const normalizedPrefix = normalizePath(prefix);
  return !normalizedPrefix || normalizedPath.startsWith(`${normalizedPrefix}/`);
}

function skillFolderFromBodyPath(bodyPath?: string | null) {
  if (!bodyPath) {
    return null;
  }
  const normalized = normalizePath(bodyPath);
  if (normalized === "SKILL.md") {
    return "";
  }
  return normalized.endsWith("/SKILL.md")
    ? normalized.slice(0, -"/SKILL.md".length)
    : null;
}

function hasSkillFile(entries: RepoTreeEntry[], prefix: string) {
  const normalizedPrefix = normalizePath(prefix);
  const skillFilePath = normalizedPrefix
    ? `${normalizedPrefix}/SKILL.md`
    : "SKILL.md";
  return entries.some(
    (entry) => entry.type === "blob" && entry.path === skillFilePath
  );
}

function hasSkillDirectory(entries: RepoTreeEntry[], prefix: string) {
  const normalizedPrefix = normalizePath(prefix);
  if (!normalizedPrefix) {
    return false;
  }

  if (hasSkillFile(entries, normalizedPrefix)) {
    return true;
  }

  const dirPrefix = `${normalizedPrefix}/`;
  return entries.some((entry) => entry.path.startsWith(dirPrefix));
}

function findSkillDirectoryCandidates(entries: RepoTreeEntry[], skillDir: string) {
  const normalizedSkillDir = normalizePath(skillDir);
  if (!normalizedSkillDir) {
    return [];
  }

  const exact = `${normalizedSkillDir}/SKILL.md`;
  const suffix = `/${normalizedSkillDir}/SKILL.md`;
  const candidates = new Set<string>();

  for (const entry of entries) {
    if (entry.type !== "blob") {
      continue;
    }

    if (entry.path === exact || entry.path.endsWith(suffix)) {
      candidates.add(entry.path.slice(0, -"SKILL.md".length - 1));
    }
  }

  return Array.from(candidates);
}

function scoreCandidate(
  candidate: string,
  { basePath, skillDir }: { basePath: string; skillDir: string }
) {
  const normalizedCandidate = normalizePath(candidate);
  const normalizedBasePath = normalizePath(basePath);
  const normalizedSkillDir = normalizePath(skillDir);
  let score = 0;

  if (normalizedCandidate === normalizedSkillDir) {
    score += 100;
  } else if (normalizedCandidate.endsWith(`/${normalizedSkillDir}`)) {
    score += 70;
  }

  if (normalizedBasePath) {
    if (normalizedCandidate === normalizedBasePath) {
      score += 25;
    } else if (normalizedCandidate.startsWith(`${normalizedBasePath}/`)) {
      score += 20;
    }
  }

  if (
    normalizedCandidate.includes("/skills/") ||
    normalizedCandidate.endsWith("/skills")
  ) {
    score += 10;
  }

  score -= normalizedCandidate.split("/").length;
  return score;
}

function normalizePath(value: string) {
  return value.replace(/^\/+/, "").replace(/\/+$/, "");
}
