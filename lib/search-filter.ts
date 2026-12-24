import { skillsTable } from "@/db/schema";
import { and, arrayOverlaps, ilike, or } from "drizzle-orm";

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

// Skills that hold every word of the query, in any order, or carry the query
// as a tag. Each condition is answered from an index (trigrams for the two
// texts), so Postgres reads only the rows that match. A word shorter than
// three characters holds no trigram; alone, it scans the table.
export function searchFilter(query: string) {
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
// its words. Undefined for a single word, which every match holds as typed.
export function closestMatch(query: string) {
  const words = searchWords(query);
  if (words[0] === query) {
    return undefined;
  }
  return or(
    holds(query),
    and(...words.map((word) => ilike(skillsTable.name, likePattern(word))))
  );
}
