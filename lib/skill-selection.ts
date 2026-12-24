import { currentRepoId } from "./skill-seo";

export const MIN_REPO_STARS = 1000;
export const MIN_DESCRIPTION_LENGTH = 40;
export const MAX_PER_REPO = 100;
export const MIN_BODY_WORDS = 200;
export const MAX_INDEXABLE = 5000;
export const NEW_REPO_DAYS = 90;
export const MAX_PER_NEW_REPO = 5;

export type SkillRow = {
  id: string;
  repoId: string;
  repoUrl: string;
  name: string;
  description: string;
  createdAt: Date;
  stars: number;
  forks: number;
  // Chosen by the last selection.
  indexable: boolean;
  // Set only by `pnpm radar`, for a new repository someone has looked at.
  githubCreatedAt: Date | null;
  // When the SKILL.md was found missing upstream; null while it is there.
  goneAt: Date | null;
};

export type SkillBody = {
  hash: string;
  words: number;
};

export type Selection = {
  selected: string[];
  dropped: {
    noBody: string[];
    tooShort: string[];
    duplicateBody: string[];
    overCap: string[];
  };
  // Non-primary copy id -> id of its selected primary.
  canonical: Map<string, string>;
};

// A renamed repository is stored under every name it had, all sharing one url.
// Letter case aside, only the name GitHub uses today is current.
function isUnderOldName({ repoId, repoUrl }: SkillRow) {
  return repoId.toLowerCase() !== currentRepoId(repoUrl).toLowerCase();
}

// Stars and forks are counted when a repository id is synced, so the ids of
// one repository disagree. Each row gets the highest count its repository has
// under any id. The copies of a skill across those ids then tie on both, and
// the ranking picks the one under the current name.
export function withRepositoryCounts<
  Row extends Pick<SkillRow, "repoUrl" | "stars" | "forks">,
>(rows: Row[]): Row[] {
  const counts = new Map<string, { stars: number; forks: number }>();
  for (const { repoUrl, stars, forks } of rows) {
    const known = counts.get(repoUrl);
    counts.set(repoUrl, {
      stars: Math.max(known?.stars ?? 0, stars),
      forks: Math.max(known?.forks ?? 0, forks),
    });
  }
  return rows.map((row) => ({ ...row, ...counts.get(row.repoUrl) }));
}

// The id GitHub would write: the current name in its own letter case.
function hasGitHubSpelling({ repoId, repoUrl }: SkillRow) {
  return repoId === currentRepoId(repoUrl);
}

function compareRank(left: SkillRow, right: SkillRow) {
  return (
    right.stars - left.stars ||
    right.forks - left.forks ||
    Number(isUnderOldName(left)) - Number(isUnderOldName(right)) ||
    // Between equals the page that is indexable keeps its address.
    Number(right.indexable) - Number(left.indexable) ||
    // With neither indexable, an id in another letter case is usually an
    // older row that no sync refreshes: it may have no body to show.
    Number(hasGitHubSpelling(right)) - Number(hasGitHubSpelling(left)) ||
    left.createdAt.getTime() - right.createdAt.getTime() ||
    (left.id < right.id ? -1 : left.id > right.id ? 1 : 0)
  );
}

// Ids recorded before a repository was renamed, as the ids of the same skills
// under its current name. An id whose skill has not moved there stays.
export function currentNameIds(ids: string[], rows: SkillRow[]) {
  const byId = new Map(rows.map((row) => [row.id, row]));
  const current = ids.map((id) => {
    const row = byId.get(id);
    if (!row || !isUnderOldName(row)) {
      return id;
    }
    const twinId = currentRepoId(row.repoUrl) + id.slice(row.repoId.length);
    return byId.has(twinId) ? twinId : id;
  });
  return [...new Set(current)];
}

function groupKey(row: SkillRow) {
  return `${row.name.toLowerCase()}\0${row.description.trim()}`;
}

// One repository that gives the same description to two names holds one
// skill twice, as ruvnet/ruflo does in .agents/skills and .claude/skills.
function repositoryGroupKey(row: SkillRow) {
  return `${row.repoUrl}\0${row.description.trim()}`;
}

// Descriptions a generator wrote for every agent of a repository, such as
// "Agent skill for coder - invoke with $agent-coder". They say nothing a
// reader could search for.
const GENERATED_DESCRIPTION = /^Agent skill for \S+ - invoke with \$\S+$/i;

export function isGeneratedDescription(description: string) {
  return GENERATED_DESCRIPTION.test(description.trim());
}

export const MIN_TEMPLATE_SKILLS = 10;

function words(value: string) {
  return value
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);
}

// A description without the words of the skill's own name, so that "Automate
// Ably tasks via Rube MCP" and "Automate Abstract tasks via Rube MCP" read
// the same. A name of several words also goes when written as one, as
// "ActiveCampaign" does for active-campaign.
export function descriptionTemplate(name: string, description: string) {
  const nameWords = words(name);
  const own = new Set(nameWords);
  for (let start = 0; start < nameWords.length; start++) {
    for (let end = start + 2; end <= nameWords.length; end++) {
      own.add(nameWords.slice(start, end).join(""));
    }
  }
  return words(description)
    .filter((word) => !own.has(word))
    .join(" ");
}

function templateKey(row: SkillRow) {
  return `${row.repoUrl}\0${descriptionTemplate(row.name, row.description)}`;
}

// Skills whose description is a template: in one repository, at least
// MIN_TEMPLATE_SKILLS names share it once their own name is taken out. A
// generator wrote one per app or agent, and they differ in nothing a reader
// could search for.
export function templatedSkillIds(rows: SkillRow[]) {
  const namesByTemplate = new Map<string, Set<string>>();
  for (const row of rows) {
    const key = templateKey(row);
    const names = namesByTemplate.get(key) ?? new Set<string>();
    namesByTemplate.set(key, names.add(row.name.toLowerCase()));
  }
  return new Set(
    rows
      .filter(
        (row) =>
          namesByTemplate.get(templateKey(row))!.size >= MIN_TEMPLATE_SKILLS
      )
      .map(({ id }) => id)
  );
}

// People search for a new repository in its first weeks, before it has the
// stars of an old one. So for its first 90 days a repository that was looked
// at skips the star floor and its best skills rank right after the proven ones.
export function isNewRepository(
  { githubCreatedAt }: Pick<SkillRow, "githubCreatedAt">,
  now = new Date()
) {
  return (
    githubCreatedAt !== null &&
    now.getTime() - githubCreatedAt.getTime() <= NEW_REPO_DAYS * 86_400_000
  );
}

function characterCount(value: string) {
  return Array.from(value).length;
}

// Ranks every skill once: the first row seen in a group is its primary, and the
// filters and repo cap then apply to primaries only. A group is the copies of
// a skill: the same name and description anywhere, or the same description
// inside one repository. Rows of a repository stored under several ids must
// carry equal counts: see withRepositoryCounts. Proven ids rank first and skip
// the filters; the ordinary ranking orders them among themselves. The skills of
// new repositories come next, but only among the candidates: a new copy of a
// skill does not become its primary. A skill whose file is gone upstream is
// left out altogether unless it is proven, so that a copy that still exists
// can be the primary.
export function rankCandidates(rows: SkillRow[], proven: string[] = []) {
  const provenIds = new Set(proven);
  const templatedIds = templatedSkillIds(rows);
  const tier = ({ id }: SkillRow) => (provenIds.has(id) ? 0 : 1);
  const primaryByGroup = new Map<string, SkillRow>();
  const primaryByRepositoryGroup = new Map<string, SkillRow>();
  const primaryOf = new Map<string, string>();
  const repoCounts = new Map<string, number>();
  const candidates: SkillRow[] = [];

  const ranked = [...rows].sort(
    (left, right) => tier(left) - tier(right) || compareRank(left, right)
  );

  for (const row of ranked) {
    if (row.goneAt !== null && !provenIds.has(row.id)) {
      continue;
    }
    const key = groupKey(row);
    const repositoryKey = repositoryGroupKey(row);
    const primary =
      primaryByGroup.get(key) ?? primaryByRepositoryGroup.get(repositoryKey);
    if (primary) {
      primaryOf.set(row.id, primary.id);
      continue;
    }
    primaryByGroup.set(key, row);
    primaryByRepositoryGroup.set(repositoryKey, row);

    const isProven = provenIds.has(row.id);
    if (
      !isProven &&
      ((row.stars < MIN_REPO_STARS && !isNewRepository(row)) ||
        characterCount(row.description.trim()) < MIN_DESCRIPTION_LENGTH ||
        isGeneratedDescription(row.description) ||
        templatedIds.has(row.id))
    ) {
      continue;
    }

    const repoKey = row.repoId.toLowerCase();
    const repoCount = repoCounts.get(repoKey) ?? 0;
    if (!isProven && repoCount >= MAX_PER_REPO) {
      continue;
    }
    repoCounts.set(repoKey, repoCount + 1);
    candidates.push(row);
  }

  const place = (row: SkillRow) =>
    provenIds.has(row.id) ? 0 : isNewRepository(row) ? 1 : 2;
  candidates.sort((left, right) => place(left) - place(right));
  return { candidates, primaryOf };
}

// `candidates` must be in ranked order, as rankCandidates returns them.
export function selectIndexable(
  candidates: SkillRow[],
  primaryOf: Map<string, string>,
  bodies: Map<string, SkillBody>,
  proven: string[] = []
): Selection {
  const dropped: Selection["dropped"] = {
    noBody: [],
    tooShort: [],
    duplicateBody: [],
    overCap: [],
  };
  const selected: string[] = [];
  const seenHashes = new Set<string>();
  const provenIds = new Set(proven);
  // New repositories come before most of the skills they may have copied, so
  // their bodies are compared with all of the others up front.
  const establishedHashes = new Set(
    candidates
      .filter((row) => !isNewRepository(row))
      .map(({ id }) => bodies.get(id)?.hash)
  );
  const newRepoCounts = new Map<string, number>();

  for (const row of candidates) {
    const { id, repoUrl } = row;
    const body = bodies.get(id);
    const isNew = isNewRepository(row);
    const newRepoCount = newRepoCounts.get(repoUrl) ?? 0;
    if (!body) {
      dropped.noBody.push(id);
    } else if (provenIds.has(id) && body.words > 0) {
      seenHashes.add(body.hash);
      selected.push(id);
    } else if (body.words < MIN_BODY_WORDS) {
      dropped.tooShort.push(id);
    } else if (
      seenHashes.has(body.hash) ||
      (isNew && establishedHashes.has(body.hash))
    ) {
      dropped.duplicateBody.push(id);
    } else if (
      selected.length >= MAX_INDEXABLE ||
      (isNew && newRepoCount >= MAX_PER_NEW_REPO)
    ) {
      dropped.overCap.push(id);
    } else {
      if (isNew) {
        newRepoCounts.set(repoUrl, newRepoCount + 1);
      }
      seenHashes.add(body.hash);
      selected.push(id);
    }
  }

  const selectedIds = new Set(selected);
  const canonical = new Map(
    [...primaryOf].filter(([, primaryId]) => selectedIds.has(primaryId))
  );

  return { selected, dropped, canonical };
}

export function stripFrontmatter(contents: string) {
  const lines = contents.split("\n");
  if (lines[0]?.trim() !== "---") {
    return contents.trim();
  }
  const end = lines.findIndex(
    (line, index) => index > 0 && line.trim() === "---"
  );
  if (end === -1) {
    return contents.trim();
  }
  return lines
    .slice(end + 1)
    .join("\n")
    .trim();
}

export function countWords(text: string) {
  return text.split(/\s+/).filter(Boolean).length;
}
