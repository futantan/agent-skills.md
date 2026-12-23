import { createHash } from "node:crypto";

import { currentRepoId } from "./skill-seo";

export const MIN_REPO_STARS = 1000;
export const MIN_DESCRIPTION_LENGTH = 40;
export const MAX_PER_REPO = 100;
export const MIN_BODY_WORDS = 200;
export const MAX_INDEXABLE = 5000;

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

function compareRank(left: SkillRow, right: SkillRow) {
  return (
    right.stars - left.stars ||
    right.forks - left.forks ||
    Number(isUnderOldName(left)) - Number(isUnderOldName(right)) ||
    // Between equals the page that is indexable keeps its address.
    Number(right.indexable) - Number(left.indexable) ||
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

function characterCount(value: string) {
  return Array.from(value).length;
}

// Ranks every skill once: the first row seen in a group is its primary, and the
// filters and repo cap then apply to primaries only. Rows of a repository
// stored under several ids must carry equal counts: see withRepositoryCounts. Proven ids rank first and
// skip the filters; the ordinary ranking orders them among themselves.
export function rankCandidates(rows: SkillRow[], proven: string[] = []) {
  const provenIds = new Set(proven);
  const tier = ({ id }: SkillRow) => (provenIds.has(id) ? 0 : 1);
  const primaryByGroup = new Map<string, SkillRow>();
  const primaryOf = new Map<string, string>();
  const repoCounts = new Map<string, number>();
  const candidates: SkillRow[] = [];

  const ranked = [...rows].sort(
    (left, right) => tier(left) - tier(right) || compareRank(left, right)
  );

  for (const row of ranked) {
    const key = groupKey(row);
    const primary = primaryByGroup.get(key);
    if (primary) {
      primaryOf.set(row.id, primary.id);
      continue;
    }
    primaryByGroup.set(key, row);

    const isProven = provenIds.has(row.id);
    if (
      !isProven &&
      (row.stars < MIN_REPO_STARS ||
        characterCount(row.description.trim()) < MIN_DESCRIPTION_LENGTH)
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

  for (const { id } of candidates) {
    const body = bodies.get(id);
    if (!body) {
      dropped.noBody.push(id);
    } else if (provenIds.has(id) && body.words > 0) {
      seenHashes.add(body.hash);
      selected.push(id);
    } else if (body.words < MIN_BODY_WORDS) {
      dropped.tooShort.push(id);
    } else if (seenHashes.has(body.hash)) {
      dropped.duplicateBody.push(id);
    } else if (selected.length >= MAX_INDEXABLE) {
      dropped.overCap.push(id);
    } else {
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

export function hashBody(text: string) {
  return createHash("sha256").update(text).digest("hex");
}
