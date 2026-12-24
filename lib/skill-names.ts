import { oneLine } from "./collections";
import { currentRepoId, metaDescription, summarize } from "./skill-seo";

// A skill name gets a page once this many repositories publish a skill
// under it.
export const NAME_PAGE_MIN_REPOSITORIES = 5;

export const SKILL_NAMES_PATH = "/skill";
export const SKILL_NAMES_PAGE_SIZE = 100;

export const NAME_VERSIONS_SHOWN = 8;
export const NAME_REPOSITORIES_SHOWN = 30;
export const RELATED_NAMES_SHOWN = 12;

// Names are compared and addressed in lower case.
export function skillNameSlug(name: string) {
  return name.toLowerCase();
}

// What a URL segment can carry without encoding. Names with spaces stay out.
export function isSkillNameSlug(slug: string) {
  return /^[a-z0-9][a-z0-9._-]*$/.test(slug);
}

export function skillNamePath(slug: string) {
  return `${SKILL_NAMES_PATH}/${slug}`;
}

export function skillNamesPath(page: number) {
  return page > 1 ? `${SKILL_NAMES_PATH}?page=${page}` : SKILL_NAMES_PATH;
}

export function hasNamePage({
  slug,
  repositories,
  indexable,
}: {
  slug: string;
  // Distinct repositories carrying the name.
  repositories: number;
  // Whether any skill with the name has a full page.
  indexable: boolean;
}) {
  return (
    isSkillNameSlug(slug) &&
    repositories >= NAME_PAGE_MIN_REPOSITORIES &&
    indexable
  );
}

// A renamed repository is stored under every id it had, all sharing one url,
// and GitHub reads urls without letter case.
export function repositoryKey(repoUrl: string) {
  return repoUrl.toLowerCase();
}

export function countRepositories(rows: { repoUrl: string }[]) {
  return new Set(rows.map(({ repoUrl }) => repositoryKey(repoUrl))).size;
}

// What two copies must share to be one version. Empty for a description the
// parser lost: nothing, or a YAML block scalar header such as ">" or "|-".
export function versionText(description: string) {
  // Some repositories quote the description in YAML and the parser keeps the
  // backslashes, so \" and " are the same text.
  const text = description
    .replace(/\\(["'])/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
  return /^[|>][+\-\d]*$/.test(text) ? "" : text;
}

const VERSION_SUMMARY_LENGTH = 200;

// A version's description for one table cell. More than its first sentence:
// versions often part ways after it.
export function versionSummary(description: string) {
  return summarize(versionText(description), VERSION_SUMMARY_LENGTH);
}

// How many of the rows name each skill as their primary.
export function countCopies(rows: { canonicalSkillId: string | null }[]) {
  const copies = new Map<string, number>();
  for (const { canonicalSkillId } of rows) {
    if (canonicalSkillId) {
      copies.set(canonicalSkillId, (copies.get(canonicalSkillId) ?? 0) + 1);
    }
  }
  return copies;
}

const byId = (a: { id: string }, b: { id: string }) =>
  a.id < b.id ? -1 : a.id > b.id ? 1 : 0;

// The skill a name page leads with: the one with a full page from the most
// starred repository, then the one more rows are copies of.
export function pickPrimary<
  Row extends { id: string; stars: number; indexable: boolean; copies: number },
>(rows: Row[]): Row | null {
  const [primary] = rows
    .filter(({ indexable }) => indexable)
    .sort((a, b) => b.stars - a.stars || b.copies - a.copies || byId(a, b));
  return primary ?? null;
}

type VersionRow = {
  id: string;
  repoId: string;
  repoUrl: string;
  description: string;
  stars: number;
  indexable: boolean;
  canonicalSkillId: string | null;
};

const isCurrentName = ({ repoId, repoUrl }: VersionRow) =>
  repoId === currentRepoId(repoUrl);

// The row a version links to: one with a full page if there is any, then the
// most starred, then the one stored under the repository's current name.
function byBestRow(a: VersionRow, b: VersionRow) {
  return (
    Number(b.indexable) - Number(a.indexable) ||
    b.stars - a.stars ||
    Number(isCurrentName(b)) - Number(isCurrentName(a)) ||
    byId(a, b)
  );
}

// Rows are one version when one is the other's primary or their descriptions
// read the same. A row with a lost description that no primary ties to
// another row cannot be placed, so it is counted apart.
export function groupVersions<Row extends VersionRow>(rows: Row[]) {
  const parent = new Map<string, string>();
  const find = (key: string): string => {
    const up = parent.get(key);
    if (up === undefined || up === key) {
      return key;
    }
    const root = find(up);
    parent.set(key, root);
    return root;
  };
  const union = (a: string, b: string) => {
    parent.set(find(a), find(b));
  };

  const tied = new Set<string>();
  for (const row of rows) {
    const text = versionText(row.description);
    if (text) {
      union(`id:${row.id}`, `text:${text}`);
    }
    if (row.canonicalSkillId) {
      union(`id:${row.id}`, `id:${row.canonicalSkillId}`);
      tied.add(row.id).add(row.canonicalSkillId);
    }
  }

  const groups = new Map<string, Row[]>();
  for (const row of rows) {
    const root = find(`id:${row.id}`);
    groups.set(root, [...(groups.get(root) ?? []), row]);
  }

  const versions: {
    description: string;
    best: Row;
    repositories: number;
  }[] = [];
  const unidentified: Row[] = [];
  for (const members of groups.values()) {
    const ranked = [...members].sort(byBestRow);
    const description =
      ranked.map((row) => versionText(row.description)).find(Boolean) ?? "";
    if (!description && !members.some(({ id }) => tied.has(id))) {
      unidentified.push(...members);
      continue;
    }
    versions.push({
      description,
      best: ranked[0],
      repositories: countRepositories(members),
    });
  }

  return {
    versions: versions.sort(
      (a, b) =>
        b.repositories - a.repositories ||
        b.best.stars - a.best.stars ||
        byId(a.best, b.best)
    ),
    unidentified,
  };
}

// One entry per repository, most starred first. The id is the one its page
// lives under: the current GitHub name when it is stored or has a page of its
// own, otherwise the id the skill is stored under. Stars are the ones that
// page shows.
export function listRepositories(
  rows: { repoId: string; repoUrl: string; stars: number }[],
  hasRepoPage: (repoId: string) => boolean
) {
  const byRepository = new Map<string, typeof rows>();
  for (const row of rows) {
    const key = repositoryKey(row.repoUrl);
    byRepository.set(key, [...(byRepository.get(key) ?? []), row]);
  }
  return [...byRepository.values()]
    .map((stored) => {
      const currentId = currentRepoId(stored[0].repoUrl);
      const [top] = [...stored].sort(
        (a, b) => b.stars - a.stars || (a.repoId < b.repoId ? -1 : 1)
      );
      const current = stored.find(({ repoId }) => repoId === currentId);
      if (current) {
        return { id: currentId, stars: current.stars };
      }
      return {
        id: hasRepoPage(currentId) ? currentId : top.repoId,
        stars: top.stars,
      };
    })
    .sort((a, b) => b.stars - a.stars || byId(a, b));
}

// Other names with a page: the same family first ("pdf" and "pdf-editor"),
// then names the primary's repository also publishes. Within each part, the
// name more repositories carry comes first.
export function relatedNames<
  Entry extends { slug: string; repositories: number },
>(
  slug: string,
  entries: Entry[],
  repositoryMates: Set<string>,
  limit = RELATED_NAMES_SHOWN
) {
  const others = entries.filter((entry) => entry.slug !== slug);
  const inFamily = (other: string) =>
    other.startsWith(`${slug}-`) || slug.startsWith(`${other}-`);
  const byRepositories = (a: Entry, b: Entry) =>
    b.repositories - a.repositories || (a.slug < b.slug ? -1 : 1);
  const family = others.filter((entry) => inFamily(entry.slug));
  const mates = others.filter(
    (entry) => !inFamily(entry.slug) && repositoryMates.has(entry.slug)
  );
  return [...family.sort(byRepositories), ...mates.sort(byRepositories)].slice(
    0,
    limit
  );
}

const number = (value: number) => value.toLocaleString("en-US");

const TITLE_LENGTH = 65;

// The longest form that fits a search result title.
export function skillNameTitle(slug: string, repositories: number) {
  const count = `${number(repositories)} Repositories`;
  const forms = [
    `${slug} Skill: Install, GitHub Source, ${count}`,
    `${slug} Skill: Install, GitHub, ${count}`,
    `${slug} Skill: Install and GitHub Source`,
  ];
  return forms.find((form) => form.length <= TITLE_LENGTH) ?? `${slug} Skill`;
}

// With the site name where both fit, as the root layout would add it.
export function titleWithSiteName(title: string, siteName: string) {
  const full = `${title} | ${siteName}`;
  return full.length <= TITLE_LENGTH ? full : title;
}

export type SkillNameSummary = {
  slug: string;
  // The primary's own spelling of the name, which the install command needs.
  name: string;
  description: string;
  repoId: string;
  // The folder on GitHub that holds the primary's SKILL.md.
  githubUrl: string;
  stars: number;
  repositories: number;
  versions: number;
  // Repositories in the most common version.
  largestVersion: number;
  unidentified: number;
  installCommand: string;
};

const plural = (count: number, one: string, many: string) =>
  `${number(count)} ${count === 1 ? one : many}`;

export function skillNameDescription(summary: SkillNameSummary) {
  const { slug, repoId, stars, repositories, versions } = summary;
  const says = oneLine(summary.description);
  return metaDescription(
    `Install the ${slug} skill from ${repoId} (${number(stars)} GitHub stars). ${plural(repositories, "repository carries", "repositories carry")} it in ${plural(versions, "version", "versions")}.${says ? ` ${says}` : ""}`
  );
}

export type FaqItem = {
  question: string;
  answer: string;
  link?: { label: string; href: string };
};

// Every answer is made of this name's figures.
export function skillNameFaq(summary: SkillNameSummary): FaqItem[] {
  const {
    slug,
    repoId,
    githubUrl,
    stars,
    repositories,
    versions,
    unidentified,
  } = summary;
  const says = oneLine(summary.description);
  const starred = `${number(stars)} GitHub ${stars === 1 ? "star" : "stars"}`;
  const carried = plural(repositories, "repository", "repositories");
  const unread =
    unidentified > 0
      ? ` ${plural(unidentified, "more repository has", "more repositories have")} a description we could not read, so ${unidentified === 1 ? "it is" : "they are"} not counted as a version.`
      : "";

  return [
    {
      question: `What is the ${slug} skill?`,
      answer: `${slug} is an agent skill: a SKILL.md file an agent loads when a task matches its description.${says ? ` Its description says: ${says}` : ""} The most starred repository that publishes it is ${repoId}, with ${starred}.`,
    },
    {
      question: `Where is the ${slug} GitHub repository?`,
      answer: `Its most starred source is the ${repoId} repository on GitHub (${githubUrl}). ${carried} in this directory ${repositories === 1 ? "publishes" : "publish"} a skill named ${slug}, so check the owner before you install one.`,
      link: { label: `${repoId} on GitHub`, href: githubUrl },
    },
    {
      question: `How do I install ${slug}?`,
      answer: `Run ${summary.installCommand} in your project. The skill is a SKILL.md file, so it works in Claude Code and in other agents that load skills.`,
    },
    {
      question: `Are there different versions of ${slug}?`,
      answer:
        versions > 1
          ? `Yes. The ${carried} carry ${number(versions)} versions that differ in their description, and the most common one is in ${plural(summary.largestVersion, "repository", "repositories")}.${unread}`
          : `No. Every copy whose description we could read is the same version, found in ${plural(summary.largestVersion, "repository", "repositories")}.${unread}`,
    },
  ];
}
