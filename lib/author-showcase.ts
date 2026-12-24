import { slugifyAuthorName } from "./author-utils";
import { escapeXml, estimateTextWidth } from "./badge";
import { absoluteUrl, siteConfig } from "./site-config";
import {
  currentRepoId,
  listOncePerRepository,
  metaDescription,
} from "./skill-seo";

// An author page is indexable once it leads to this many skills that can be
// read here in full. Below that it says little a repository page does not,
// and the site is judged by its thinnest indexable pages.
export const AUTHOR_INDEX_MIN_SKILLS = 3;

export function authorPageIndexable(indexableSkills: number) {
  return indexableSkills >= AUTHOR_INDEX_MIN_SKILLS;
}

export function authorPath(slug: string) {
  return `/authors/${encodeURIComponent(slug)}`;
}

// The README card of an author, served by app/authors/[author]/card.svg.
export function authorCardPath(slug: string) {
  return `${authorPath(slug)}/card.svg`;
}

// The social card, served by app/authors/[author]/opengraph-image.
export function authorImagePath(slug: string) {
  return `${authorPath(slug)}/opengraph-image`;
}

const number = (value: number) => value.toLocaleString("en-US");

const plural = (count: number, one: string, many: string) =>
  `${number(count)} ${count === 1 ? one : many}`;

export function agentSkillsLabel(count: number) {
  return plural(count, "agent skill", "agent skills");
}

export function repositoriesLabel(count: number) {
  return plural(count, "repository", "repositories");
}

// Some frontmatter authors are an address alone, or a name with addresses
// after it: "Jo <jo@example.com> (https://example.com)", "Jo | https://…", or
// a Markdown link. The page shows the name.
export function authorDisplayName(name: string | null, slug: string) {
  const shown = (name ?? "")
    .trim()
    .replace(/^\[([^\]]+)\]\(.*\)$/, "$1")
    .replace(/\s+[<(|].*$/, "")
    .trim();
  const isAddress = /^(?:https?:|(?:www\.)?github\.com\/|\S+@\S+\.)/i.test(
    shown
  );
  return shown && !isAddress ? shown : slug;
}

type RepoRow = {
  id: string;
  url: string;
  stars: number;
  skillCount: number;
  indexableCount: number;
};

const AVATAR_HOST = "avatars.githubusercontent.com";

// An author's slug is their GitHub login. The avatar stored with a skill is
// GitHub's placeholder, so the picture comes from a repository the author
// owns, or from the address GitHub redirects to an account's avatar.
export function authorAvatarUrl(
  slug: string,
  repositories: { url: string; ownerAvatarUrl: string | null }[]
) {
  const own = repositories.find(
    (repo) => repo.ownerAvatarUrl && ownsRepository(slug, repo.url)
  );
  return (
    own?.ownerAvatarUrl ?? `https://github.com/${encodeURIComponent(slug)}.png`
  );
}

// The same avatar at `size` pixels, or null for an address that is not one of
// the two GitHub serves avatars from.
export function avatarAtSize(avatarUrl: string, size: number) {
  try {
    const url = new URL(avatarUrl);
    if (url.protocol !== "https:") {
      return null;
    }
    if (url.hostname === AVATAR_HOST) {
      url.searchParams.set("s", String(size));
      return url.toString();
    }
    if (url.hostname === "github.com" && /^\/[^/]+\.png$/.test(url.pathname)) {
      url.searchParams.set("size", String(size));
      return url.toString();
    }
    return null;
  } catch {
    return null;
  }
}

// A repository belongs to the account GitHub lists it under today. One that
// moved to another account keeps its old id here, and its stars are no longer
// the old account's.
export function ownsRepository(slug: string, repoUrl: string) {
  return currentRepoId(repoUrl).split("/")[0].toLowerCase() === slug;
}

// A repository stored under several ids (an old name, another letter case) is
// one repository. It is listed under the id holding the most skills with a
// full page, where its repository page lives. The ids repeat each other's
// skills, so it has as many as its fullest id, while a skill has a full page
// under one id only, so those add up.
function mergeRepositoryIds<Row extends RepoRow>(rows: Row[]) {
  const idsOf = new Map<string, Row[]>();
  for (const row of rows) {
    idsOf.set(row.url, [...(idsOf.get(row.url) ?? []), row]);
  }
  return [...idsOf.values()].map((ids) => {
    const mostFullPages = Math.max(...ids.map((row) => row.indexableCount));
    const [listed] = listOncePerRepository(
      ids.filter((row) => row.indexableCount === mostFullPages)
    );
    return {
      ...listed,
      skillCount: Math.max(...ids.map((row) => row.skillCount)),
      indexableCount: ids.reduce((sum, row) => sum + row.indexableCount, 0),
    };
  });
}

// The repositories holding an author's skills, each GitHub repository once,
// the author's own first and the most starred first among them. A skill names
// its author in its frontmatter, so some sit in repositories of other people.
export function listAuthorRepositories<Row extends RepoRow>(
  slug: string,
  rows: Row[]
) {
  return mergeRepositoryIds(rows)
    .map((repo) => ({ ...repo, owned: ownsRepository(slug, repo.url) }))
    .sort(
      (left, right) =>
        Number(right.owned) - Number(left.owned) ||
        right.stars - left.stars ||
        right.skillCount - left.skillCount ||
        (left.id < right.id ? -1 : 1)
    );
}

export type AuthorTotals = {
  skills: number;
  indexableSkills: number;
  repositories: number;
  // Of the repositories the author owns: the stars of someone else's
  // repository are not theirs.
  stars: number;
};

export function authorTotals(
  repositories: (RepoRow & { owned: boolean })[]
): AuthorTotals {
  const sum = (pick: (repo: RepoRow & { owned: boolean }) => number) =>
    repositories.reduce((total, repo) => total + pick(repo), 0);
  return {
    skills: sum((repo) => repo.skillCount),
    indexableSkills: sum((repo) => repo.indexableCount),
    repositories: repositories.length,
    stars: sum((repo) => (repo.owned ? repo.stars : 0)),
  };
}

export type AuthorEntry = {
  slug: string;
  name: string;
  avatarUrl: string;
  skillCount: number;
  // What the author's page counts, so the sitemap lists the page exactly
  // when the page says it is indexable.
  indexableCount: number;
  repositoryCount: number;
  stars: number;
};

type LeaderboardRow = RepoRow & {
  slug: string;
  ownerAvatarUrl: string | null;
};

// Every author with the totals of their page, most starred first.
export function buildAuthorLeaderboard(
  authors: { slug: string; name: string | null }[],
  rows: LeaderboardRow[]
): AuthorEntry[] {
  const rowsOf = new Map<string, LeaderboardRow[]>();
  for (const row of rows) {
    const own = rowsOf.get(row.slug) ?? [];
    own.push(row);
    rowsOf.set(row.slug, own);
  }
  return authors
    .map(({ slug, name }) => {
      const own = rowsOf.get(slug) ?? [];
      const totals = authorTotals(listAuthorRepositories(slug, own));
      return {
        slug,
        name: authorDisplayName(name, slug),
        avatarUrl: authorAvatarUrl(slug, own),
        skillCount: totals.skills,
        indexableCount: totals.indexableSkills,
        repositoryCount: totals.repositories,
        stars: totals.stars,
      };
    })
    .sort(
      (left, right) =>
        right.stars - left.stars ||
        right.skillCount - left.skillCount ||
        (left.slug < right.slug ? -1 : 1)
    );
}

export type AuthorRank = {
  authors: number;
  // null without a star: there is nothing to rank.
  byStars: number | null;
  bySkills: number;
};

// Authors with the same number share a place, and the next place is skipped.
export function authorRank(
  board: AuthorEntry[],
  slug: string
): AuthorRank | null {
  const entry = board.find((other) => other.slug === slug);
  if (!entry) {
    return null;
  }
  const ahead = (pick: (other: AuthorEntry) => number) =>
    board.filter((other) => pick(other) > pick(entry)).length;
  return {
    authors: board.length,
    byStars: entry.stars > 0 ? ahead((other) => other.stars) + 1 : null,
    bySkills: ahead((other) => other.skillCount) + 1,
  };
}

// The one place a card has room for: by stars, or by skills for an author
// whose repositories have none.
export function headlineRank(rank: AuthorRank | null) {
  if (!rank) {
    return null;
  }
  return rank.byStars
    ? { place: rank.byStars, authors: rank.authors, by: "stars" as const }
    : { place: rank.bySkills, authors: rank.authors, by: "skills" as const };
}

// One page of the authors index. Authors with an indexable skill come first,
// as before; inside each part the order is by stars. `starRank` is the place
// among all authors, so it skips the ones listed in the other part.
export function leaderboardPage(
  board: AuthorEntry[],
  page: number,
  pageSize: number
) {
  let place = 0;
  const ranked = board.map((entry, index) => {
    if (index === 0 || board[index - 1].stars !== entry.stars) {
      place = index + 1;
    }
    return { ...entry, starRank: entry.stars > 0 ? place : null };
  });
  const ordered = [
    ...ranked.filter((entry) => entry.indexableCount > 0),
    ...ranked.filter((entry) => entry.indexableCount === 0),
  ];
  return {
    authors: ordered.slice((page - 1) * pageSize, page * pageSize),
    total: board.length,
  };
}

type CopyRow = {
  // The author's skill that was copied.
  originalId: string;
  // The repository holding the copy.
  repoId: string;
  repoUrl: string;
  stars: number;
};

// Who copied an author's skills. A repository of the author's own is not
// someone copying them, and a GitHub repository stored under two ids is one.
export function summarizeCopies(slug: string, rows: CopyRow[]) {
  const repositories = new Map<
    string,
    { id: string; stars: number; skills: Set<string> }
  >();
  const reposOfSkill = new Map<string, Set<string>>();
  for (const { originalId, repoId, repoUrl, stars } of rows) {
    if (ownsRepository(slug, repoUrl)) {
      continue;
    }
    const repo = repositories.get(repoUrl) ?? {
      id: repoId,
      stars,
      skills: new Set<string>(),
    };
    // Named as GitHub names it today when that id is stored.
    if (repoId === currentRepoId(repoUrl)) {
      repo.id = repoId;
    }
    repo.stars = Math.max(repo.stars, stars);
    repo.skills.add(originalId);
    repositories.set(repoUrl, repo);
    reposOfSkill.set(
      originalId,
      (reposOfSkill.get(originalId) ?? new Set<string>()).add(repoUrl)
    );
  }
  return {
    repositoryCount: repositories.size,
    skillCount: reposOfSkill.size,
    // Skill id to the number of repositories carrying a copy of it.
    bySkill: Object.fromEntries(
      [...reposOfSkill].map(([id, repos]) => [id, repos.size])
    ) as Record<string, number>,
    repositories: [...repositories.values()]
      .map(({ id, stars, skills }) => ({ id, stars, skillCount: skills.size }))
      .sort(
        (left, right) =>
          right.stars - left.stars ||
          right.skillCount - left.skillCount ||
          (left.id < right.id ? -1 : 1)
      ),
  };
}

type SkillRow = {
  id: string;
  repoId: string;
  name: string;
  indexable: boolean;
};

// An author's skills under the ids their repositories are listed by. Of a
// repository's other ids a skill stays when it has a full page, or when the
// listed id has no skill of its name; a skill of the listed id gives way to
// the full page a namesake has under another id.
export function skillsOfListedRepositories<Skill extends SkillRow>(
  skills: Skill[],
  listedIdOf: ReadonlyMap<string, string>
) {
  const located = skills.flatMap((skill) => {
    const repoId = listedIdOf.get(skill.repoId);
    return repoId
      ? [{ skill, repoId, key: `${repoId}\0${skill.name.toLowerCase()}` }]
      : [];
  });
  const isListed = ({ skill, repoId }: (typeof located)[number]) =>
    skill.repoId === repoId;
  const fullPageElsewhere = new Set(
    located
      .filter((entry) => !isListed(entry) && entry.skill.indexable)
      .map(({ key }) => key)
  );
  const first = located.filter(
    (entry) =>
      entry.skill.indexable ||
      (isListed(entry) && !fullPageElsewhere.has(entry.key))
  );
  const taken = new Set(first.map(({ key }) => key));
  const kept = new Set(first.map(({ skill }) => skill.id));
  for (const { skill, key } of located) {
    if (!kept.has(skill.id) && !taken.has(key)) {
      taken.add(key);
      kept.add(skill.id);
    }
  }
  return located
    .filter(({ skill }) => kept.has(skill.id))
    .map(({ skill, repoId }) => ({ ...skill, repoId }));
}

// The skills an author's page leads with: those with a full page first, then
// the ones most repositories copied, then by the stars of their repository.
export function pickTopSkills<Skill extends SkillRow>(
  skills: Skill[],
  repositories: { id: string; stars: number }[],
  copiesBySkill: Record<string, number>,
  limit: number
) {
  const starsOf = new Map(repositories.map(({ id, stars }) => [id, stars]));
  const copies = (skill: Skill) => copiesBySkill[skill.id] ?? 0;
  return skills
    .filter((skill) => starsOf.has(skill.repoId))
    .sort(
      (left, right) =>
        Number(right.indexable) - Number(left.indexable) ||
        copies(right) - copies(left) ||
        starsOf.get(right.repoId)! - starsOf.get(left.repoId)! ||
        left.name.localeCompare(right.name) ||
        (left.id < right.id ? -1 : 1)
    )
    .slice(0, limit);
}

// The first skills of each repository, in the order they arrive.
export function firstSkillsByRepository<Skill extends SkillRow>(
  skills: Skill[],
  limit: number
) {
  const byRepository = new Map<string, Skill[]>();
  for (const skill of skills) {
    const listed = byRepository.get(skill.repoId) ?? [];
    if (listed.length < limit) {
      byRepository.set(skill.repoId, [...listed, skill]);
    }
  }
  return byRepository;
}

type Headline = { name: string; totals: AuthorTotals };

const AUTHOR_TITLE_LENGTH = 60;

// People search for "{name} skills" and "{handle} skills", so the title leads
// with the name and has the GitHub handle where it is another word. What does
// not fit is dropped from the end.
export function authorTitle({
  slug,
  name,
  totals,
}: Headline & { slug: string }) {
  const searched = /\bskills$/i.test(name) ? name : `${name} skills`;
  const withHandle =
    slugifyAuthorName(name) === slug || name.toLowerCase() === slug
      ? searched
      : `${searched} (${slug})`;
  const full = `${withHandle}: ${agentSkillsLabel(totals.skills)}`;
  return (
    [full, withHandle].find((title) => title.length <= AUTHOR_TITLE_LENGTH) ??
    searched
  );
}

export function authorDescription({ name, totals }: Headline) {
  const where = `in ${repositoriesLabel(totals.repositories)} on GitHub`;
  const stars = totals.stars > 0 ? ` with ${number(totals.stars)} stars` : "";
  return metaDescription(
    `${agentSkillsLabel(totals.skills)} by ${name} ${where}${stars}. See the top skills, read each SKILL.md and install with one command.`
  );
}

// What a share to X or LinkedIn starts with.
export function authorShareText({ name, totals }: Headline) {
  return `${agentSkillsLabel(totals.skills)} by ${name} on ${siteConfig.site.name}`;
}

export function authorShareLinks(slug: string, text: string) {
  const url = absoluteUrl(authorPath(slug));
  return {
    url,
    x: `https://x.com/intent/post?${new URLSearchParams({ text, url })}`,
    linkedin: `https://www.linkedin.com/sharing/share-offsite/?${new URLSearchParams({ url })}`,
  };
}

// The Markdown that puts the card in a README, linked to the author's page.
export function authorCardMarkdown(slug: string, name: string) {
  const alt = `${name.replace(/[[\]]/g, "")} on ${siteConfig.site.name}`;
  return `[![${alt}](${absoluteUrl(authorCardPath(slug))})](${absoluteUrl(authorPath(slug))})`;
}

const CARD_WIDTH = 495;
const CARD_HEIGHT = 195;
const CARD_PADDING = 26;
// System typefaces only: nothing in the card may load from another address.
const CARD_SERIF = "Georgia,Times New Roman,Times,serif";
const CARD_SANS = "Helvetica Neue,Helvetica,Arial,sans-serif";
const CARD_COLUMN_GAP = 26;

// Paper, ink and one green: the card is set like a printed index card, on
// the page, in the social image and in a README.
export const CARD_COLORS = {
  background: "#f4eee1",
  border: "#cfc6b3",
  accent: "#0f5c55",
  text: "#17201e",
  muted: "#6a6f69",
};

// estimateTextWidth measures Verdana at 11px; bold runs about a ninth wider.
function textWidth(
  text: string,
  size: number,
  { bold = false, spacing = 0 } = {}
) {
  return (
    estimateTextWidth(text) * (size / 11) * (bold ? 1.12 : 1) +
    spacing * Array.from(text).length
  );
}

// The largest size at which the text fits, and the text cut short when even
// the smallest does not.
function fitText(text: string, maxWidth: number, sizes: number[]) {
  const smallest = sizes[sizes.length - 1];
  const size =
    sizes.find((size) => textWidth(text, size, { bold: true }) <= maxWidth) ??
    smallest;
  let shown = text;
  const chars = Array.from(text);
  for (
    let length = chars.length - 1;
    length > 0 && textWidth(shown, size, { bold: true }) > maxWidth;
    length -= 1
  ) {
    shown = `${chars.slice(0, length).join("").trimEnd()}…`;
  }
  return { text: shown, size };
}

// A million and more is shortened, so four numbers always fit side by side.
function cardNumber(value: number) {
  return value >= 1_000_000
    ? `${(Math.floor(value / 100_000) / 10).toLocaleString("en-US")}M`
    : number(value);
}

type AuthorCardInput = {
  slug: string;
  name: string;
  totals: AuthorTotals;
  // Other repositories carrying a copy of one of the author's skills.
  copiedBy: number;
  rank: AuthorRank | null;
};

// The numbers a card shows, in order. Stars and copies are left out at zero.
export function authorCardStats({
  totals,
  copiedBy,
}: Pick<AuthorCardInput, "totals" | "copiedBy">) {
  return [
    { label: "Skills", value: totals.skills, unit: "" },
    { label: "Repositories", value: totals.repositories, unit: "" },
    ...(totals.stars > 0
      ? [{ label: "GitHub stars", value: totals.stars, unit: "" }]
      : []),
    ...(copiedBy > 0
      ? [
          {
            label: "Copied by",
            value: copiedBy,
            unit: copiedBy === 1 ? "repo" : "repos",
          },
        ]
      : []),
  ];
}

export function rankText(rank: AuthorRank | null) {
  const headline = headlineRank(rank);
  return headline
    ? `#${number(headline.place)} of ${number(headline.authors)} by ${headline.by}`
    : null;
}

// A card for a README: text only, because GitHub serves an SVG through its
// image proxy and nothing inside it may load from another address.
export function buildAuthorCardSvg(input: AuthorCardInput) {
  const { slug, name } = input;
  const inner = CARD_WIDTH - CARD_PADDING * 2;
  const title = fitText(name, inner, [36, 30, 25, 21]);
  const rank = rankText(input.rank);
  const address = fitText(
    `${siteConfig.site.url.replace(/^https:\/\//, "")}${authorPath(slug)}`,
    inner / 1.12,
    [10]
  );
  const label = escapeXml(
    [
      `${name} on ${siteConfig.site.name}`,
      ...authorCardStats(input).map(
        ({ label, value, unit }) =>
          `${label}: ${number(value)}${unit ? ` ${unit}` : ""}`
      ),
      ...(rank ? [`Rank ${rank}`] : []),
    ].join(". ")
  );

  // Widths are measured as bold Verdana, which is wider than the serif the
  // figures are set in, so a column never runs into the next.
  const stats = authorCardStats(input).map(({ label, value, unit }) => {
    const figure = cardNumber(value);
    const figureWidth = Math.ceil(textWidth(figure, 20, { bold: true }));
    const width = Math.ceil(
      Math.max(
        textWidth(label, 10),
        figureWidth + (unit ? 5 + textWidth(unit, 11) : 0)
      )
    );
    return { label, figure, figureWidth, unit, width };
  });
  // The gap between columns closes up when four wide numbers fill the row.
  const free = inner - stats.reduce((total, { width }) => total + width, 0);
  const gap = Math.max(
    8,
    Math.min(CARD_COLUMN_GAP, Math.floor(free / (stats.length - 1)))
  );
  let x = CARD_PADDING;
  const columns = stats.map(({ label, figure, figureWidth, unit, width }) => {
    const column =
      `<text x="${x}" y="116" font-size="10" fill="${CARD_COLORS.muted}">${escapeXml(label)}</text>` +
      `<text x="${x}" y="143" font-family="${CARD_SERIF}" font-size="26" fill="${CARD_COLORS.text}" textLength="${figureWidth}" lengthAdjust="spacing">${escapeXml(figure)}</text>` +
      (unit
        ? `<text x="${x + figureWidth + 5}" y="143" font-family="${CARD_SERIF}" font-size="13" font-style="italic" fill="${CARD_COLORS.muted}">${escapeXml(unit)}</text>`
        : "");
    x += width + gap;
    return column;
  });

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${CARD_WIDTH}" height="${CARD_HEIGHT}" viewBox="0 0 ${CARD_WIDTH} ${CARD_HEIGHT}" role="img" aria-label="${label}">` +
    `<title>${label}</title>` +
    `<rect width="${CARD_WIDTH}" height="${CARD_HEIGHT}" fill="${CARD_COLORS.background}"/>` +
    `<rect x=".5" y=".5" width="${CARD_WIDTH - 1}" height="${CARD_HEIGHT - 1}" fill="none" stroke="${CARD_COLORS.border}"/>` +
    `<rect width="${CARD_WIDTH}" height="4" fill="${CARD_COLORS.text}"/>` +
    `<g font-family="${CARD_SANS}" text-rendering="geometricPrecision">` +
    `<text x="${CARD_PADDING}" y="34" font-family="${CARD_SERIF}" font-size="13" font-style="italic" fill="${CARD_COLORS.accent}">Agent skills by</text>` +
    (rank
      ? `<text x="${CARD_WIDTH - CARD_PADDING}" y="34" font-family="${CARD_SERIF}" font-size="13" font-style="italic" text-anchor="end" fill="${CARD_COLORS.accent}">${escapeXml(rank.replace(/^#/, "No. "))}</text>`
      : "") +
    `<text x="${CARD_PADDING}" y="${title.size > 25 ? 76 : 73}" font-size="${title.size}" fill="${CARD_COLORS.text}" font-family="${CARD_SERIF}">${escapeXml(title.text)}</text>` +
    `<path d="M${CARD_PADDING} 94.5H${CARD_WIDTH - CARD_PADDING}" stroke="${CARD_COLORS.text}"/>` +
    columns.join("") +
    `<path d="M${CARD_PADDING} 160.5H${CARD_WIDTH - CARD_PADDING}" stroke="${CARD_COLORS.border}"/>` +
    `<text x="${CARD_PADDING}" y="179" font-size="10" fill="${CARD_COLORS.muted}">${escapeXml(address.text)}</text>` +
    `</g></svg>`
  );
}
