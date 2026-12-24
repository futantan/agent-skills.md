import { skillsTable } from "@/db/schema";
import { arrayOverlaps, ilike, or } from "drizzle-orm";

// The LIKE pattern for text that contains the query. In a pattern % and _ are
// wildcards and \ escapes them, so all three are escaped in the query.
export function likePattern(query: string) {
  return `%${query.replace(/[\\%_]/g, "\\$&")}%`;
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

// Skills whose name or description contains the query, or that carry it as a
// tag. Each of the three is answered from an index (trigrams for the two
// texts), so Postgres reads only the rows that match. A query shorter than
// three characters holds no trigram and still scans the table.
export function searchFilter(query: string) {
  const pattern = likePattern(query);
  return or(
    ilike(skillsTable.name, pattern),
    ilike(skillsTable.description, pattern),
    arrayOverlaps(skillsTable.tags, tagSpellings(query))
  );
}
