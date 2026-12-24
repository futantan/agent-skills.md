import { reposTable, skillsTable } from "@/db/schema";
import { and, arrayOverlaps, ilike, or, sql } from "drizzle-orm";

// The LIKE pattern for text that contains the query. In a pattern % and _ are
// wildcards and \ escapes them, so all three are escaped in the query. A space
// becomes _, any one character, because names write it as a hyphen.
export function likePattern(query: string) {
  return `%${query.replace(/[\\%_]/g, "\\$&").replace(/\s/g, "_")}%`;
}

// The letter cases a tag is stored in: as typed, lower case, upper case, a
// capital first letter and a capital on every word. Tags are matched whole
// through their index, which compares exactly, so a tag in any other mix of
// cases ("PyTorch") is found by its name only as it is written.
export function tagSpellings(query: string) {
  const lower = query.toLowerCase();
  return [
    ...new Set([
      query,
      lower,
      query.toUpperCase(),
      lower.replace(/^\p{L}/u, (letter) => letter.toUpperCase()),
      lower.replace(/(^|[^\p{L}\p{N}])\p{L}/gu, (match) => match.toUpperCase()),
    ]),
  ];
}

const FILLER_WORDS = new Set(
  "a an and are find for from in is my of on or that the to with".split(" ")
);
const isFiller = (word: string | undefined) =>
  word === undefined || FILLER_WORDS.has(word.toLowerCase());

// The words of a query that a skill has to hold. "skill" is one of them in
// "skill creator", not in "trading skill" or "skill for pull requests". Next
// to "skill", Claude is the program that runs it: "claude trading skill" asks
// for trading.
export function searchWords(query: string) {
  const task = /\bskills?\b/i.test(query)
    ? query.replace(/\bclaude( code)?\b/gi, " ")
    : query;
  const words = task.trim().split(/\s+/);
  const kept = words.filter(
    (word, index) =>
      word !== "" &&
      !isFiller(word) &&
      !(/^skills?$/i.test(word) && isFiller(words[index + 1]))
  );
  return kept.length > 0 ? [...new Set(kept)] : [query];
}

// Text in the name or the description, or a whole tag.
const holds = (text: string) => {
  const pattern = likePattern(text);
  return or(
    ilike(skillsTable.name, pattern),
    ilike(skillsTable.description, pattern),
    arrayOverlaps(skillsTable.tags, tagSpellings(text))
  );
};

// What a query names on GitHub: an owner ("anthropics"), a repository
// ("anthropics/skills"), a skill in it by its id or folder, or the address of
// any of them. Any single word may be an owner, and "ci/cd" a repository; the
// database tells. Undefined for a query of several words.
export function githubPath(query: string) {
  const match =
    /^(?:(?:https?:\/\/)?(?:www\.)?github\.com\/)?([a-z\d-]+)(?:\/([\w.-]+)?(?:\/([^\s?#]*))?(?:[?#]\S*)?)?$/i.exec(
      query.trim()
    );
  if (!match) {
    return undefined;
  }
  const [, owner, repo, rest = ""] = match;
  return {
    owner: owner.toLowerCase(),
    repo: repo?.toLowerCase().replace(/\.git$/, ""),
    skill: rest
      .replace(/(^|\/)SKILL\.md$/i, "")
      .split("/")
      .filter(Boolean)
      .at(-1),
  };
}

// Skills of the owner or repository a query names. A renamed repository
// answers to both names: its rows keep the old id and carry the new URL. The
// ids are read into an array first, because Postgres can combine that with the
// other indexes of a search, while "in (select ...)" makes it scan the table.
const isFrom = ({ owner, repo }: { owner: string; repo?: string }) => {
  const isNamed = repo
    ? sql`lower(${reposTable.id}) = ${`${owner}/${repo}`} or lower(${reposTable.url}) = ${`https://github.com/${owner}/${repo}`}`
    : sql`lower(${reposTable.owner}) = ${owner}`;
  return sql`${skillsTable.repoId} = any(array(select ${reposTable.id} from ${reposTable} where ${isNamed}))`;
};

// Skills that hold every word of the query, in any order, carry the query as
// a tag, or come from the owner or repository it names. Each condition is answered from an index (trigrams for the two
// texts), so Postgres reads only the rows that match. A word shorter than
// three characters holds no trigram; alone, it scans the table.
export function searchFilter(query: string) {
  const path = githubPath(query);
  if (path) {
    return or(holds(query), isFrom(path));
  }
  const words = searchWords(query);
  if (words.length === 1) {
    return holds(words[0]);
  }
  return or(
    and(...words.map(holds)),
    arrayOverlaps(skillsTable.tags, tagSpellings(query))
  );
}

// The matches to list first: the query as it was typed, or a name with all of
// its words; for a repository its skills, or the one skill the query names.
// Undefined for any other single word, which every match holds as typed.
export function closestMatch(query: string) {
  const path = githubPath(query);
  if (path?.repo) {
    return and(
      isFrom(path),
      path.skill
        ? sql`${skillsTable.name} ~* ${namePatterns(path.skill).whole}`
        : undefined
    );
  }
  const words = searchWords(query);
  if (words[0] === query) {
    return undefined;
  }
  return or(
    holds(query),
    and(...words.map((word) => ilike(skillsTable.name, likePattern(word))))
  );
}

// Postgres regular expressions for a name that is the words of the query and
// nothing else, and for one that holds each of them as a whole word: "canva"
// is a word of "canva-agent-guide", not of "canvas-design".
export function namePatterns(query: string) {
  const words = searchWords(query)
    .flatMap((word) => word.split(/\s+/))
    .map((word) => word.replace(/[^\p{L}\p{N}]/gu, "\\$&"));
  return {
    whole: `^${words.join("[^a-z0-9]+")}$`,
    words: words.map((word) => `(^|[^a-z0-9])${word}([^a-z0-9]|$)`),
  };
}

// How near a skill's name is to the query: 0 when it is the query, 1 when it
// holds every word, 2 otherwise.
export function nameDistance(query: string) {
  const { whole, words } = namePatterns(query);
  return sql<number>`case
    when ${skillsTable.name} ~* ${whole} then 0
    when ${and(...words.map((word) => sql`${skillsTable.name} ~* ${word}`))} then 1
    else 2
  end`;
}
