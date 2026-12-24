import { reposTable, skillsTable } from "@/db/schema";
import { ENGLISH_FOR_CHINESE } from "@/lib/chinese-terms";
import { and, arrayOverlaps, gte, ilike, or, sql } from "drizzle-orm";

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

// Chinese writes no spaces, so 前端设计 has to be cut into 前端 and 设计 to find
// a skill that says 前端界面设计.
const HAN = /\p{Script=Han}/u;
const HAN_RUNS = /\p{Script=Han}+|\P{Script=Han}+/gu;
const hanSegmenter = new Intl.Segmenter("zh", { granularity: "word" });

// What a request says around its subject: "write", "make", "recommend",
// "useful", "how to", "skill". A character alone is matched by itself.
const HAN_FILLER_WORDS = new Set(
  "技能 推荐 好用 使用 怎么 怎样 如何 什么 可以 哪些 一个".split(" ")
);
const HAN_FILLER = /^[的做写画读用去给帮我你是有和与请找]+$/u;
const isHanFiller = (word: string) =>
  HAN_FILLER_WORDS.has(word) || HAN_FILLER.test(word);

// The words of one run of Chinese characters. The segmenter returns a word it
// does not know as single characters (小, 红, 书): neighbours are one word, and
// one left over belongs to the word before it (知识库), or else to the next
// (短视频).
function hanWords(run: string) {
  const parts = Array.from(
    hanSegmenter.segment(run),
    ({ segment }) => segment
  ).reduce<{ text: string; known: boolean }[]>((words, text) => {
    const last = words.at(-1);
    return text.length === 1 && last && !last.known
      ? [...words.slice(0, -1), { text: last.text + text, known: false }]
      : [...words, { text, known: text.length > 1 }];
  }, []);
  return parts
    .map(({ text }) => text)
    .filter((text) => !isHanFiller(text))
    .reduce<string[]>((words, text) => {
      const last = words.at(-1);
      return last && (text.length === 1 || last.length === 1)
        ? [...words.slice(0, -1), last + text]
        : [...words, text];
    }, []);
}

// The words of a query in Chinese, or partly so. In one, "skill" and the
// programs that run it are never the subject, wherever they stand.
function chineseSearchWords(query: string) {
  const task = /\bskills?\b|技能/i.test(query)
    ? query.replace(/\b(claude( code)?|codex|agent|skills?)\b/gi, " ")
    : query;
  const words = task
    .split(/\s+/)
    .flatMap((token) => token.match(HAN_RUNS) ?? [])
    .flatMap((run) => (HAN.test(run) ? hanWords(run) : [run]))
    .filter((word) => !isFiller(word));
  return [...new Set(words)];
}

// A request for skills in Chinese that names no subject, such as "claude skill
// 推荐" (recommend). The list of popular skills answers it.
export function asksForAnySkill(query: string) {
  return HAN.test(query) && chineseSearchWords(query).length === 0;
}

// The words of a query that a skill has to hold. "skill" is one of them in
// "skill creator", not in "trading skill" or "skill for pull requests". Next
// to "skill", Claude and Codex are the programs that run it: "claude trading
// skill" asks for trading, and so do "best trading skills" and "agent skills
// for trading".
export function searchWords(query: string) {
  if (HAN.test(query)) {
    const words = chineseSearchWords(query);
    return words.length > 0 ? words : [query];
  }
  const isForSkills = /\bskills?\b/i.test(query);
  const asked = isForSkills
    ? query.replace(/^best\s+(?!practices?\b)/i, "")
    : query;
  const task = isForSkills
    ? asked
        .replace(/\bclaude( code)?\b/gi, " ")
        .replace(/\bcodex(?=\s+skills?\b)/gi, " ")
        .replace(/^\s*agent(?=\s+skills?\b)/i, " ")
    : query;
  const words = task.trim().split(/\s+/);
  const kept = words.filter(
    (word, index) =>
      word !== "" &&
      !isFiller(word) &&
      !(/^skills?$/i.test(word) && isFiller(words[index + 1]))
  );
  return kept.length > 0 ? [...new Set(kept)] : [asked];
}

// "engineers" as "engineer", so that a description with either is found. Short
// words and endings that are seldom a plural stay: "aws", "canvas", "nextjs".
export function singular(word: string) {
  return word.length > 4 ? word.replace(/(?<=[^\W\daijsu])s$/i, "") : word;
}

// What may follow the English for a Chinese word in a skill's name: "optimiz"
// is the beginning of "optimizer", "paper" is not that of "paperclip".
const ENGLISH_ENDING =
  "(s|e|es|ed|ers?|ors?|ing|ions?|ations?|ments?|ements?|ure|y|i[sz](e|er|ation)|ial|sis|sts?|tics|ging|ger)?";

// Dozens of repositories have a "code-review". With this many stars one leads
// the skills in Chinese; all of them would fill the first page.
const WELL_KNOWN_STARS = 50_000;

const englishFor = (word: string) =>
  Object.hasOwn(ENGLISH_FOR_CHINESE, word) ? ENGLISH_FOR_CHINESE[word] : [];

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
  if (words[0] === query && !englishFor(query).length) {
    return holds(query);
  }
  return or(
    and(
      ...words.map((word) =>
        or(
          ...[...new Set([word, singular(word), ...englishFor(word)])].map(
            holds
          )
        )
      )
    ),
    arrayOverlaps(skillsTable.tags, tagSpellings(query))
  );
}

// The matches to list first: the query as it was typed, or a name with all of
// its words; for a repository its skills, or the one skill the query names.
// In Chinese, the skills that say it in Chinese and well-known ones with just
// its English name; the others in English follow. Undefined for any other
// single word, which every match holds as typed.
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
  if (words.some((word) => englishFor(word).length > 0)) {
    return or(
      holds(query),
      and(...words.map(holds)),
      and(
        skillsTable.indexable,
        gte(reposTable.stars, WELL_KNOWN_STARS),
        sql`${skillsTable.name} ~* ${namePatterns(query).whole}`
      )
    );
  }
  if (words[0] === query) {
    return undefined;
  }
  return or(
    holds(query),
    and(
      ...words.map((word) =>
        ilike(skillsTable.name, likePattern(singular(word)))
      )
    )
  );
}

// Postgres regular expressions for a name that is the words of the query and
// nothing else, and for one that holds each of them as a whole word: "canva"
// is a word of "canva-agent-guide", not of "canvas-design".
export function namePatterns(query: string) {
  const escaped = (text: string) => text.replace(/[^\p{L}\p{N}]/gu, "\\$&");
  const words = searchWords(query)
    .flatMap((word) => word.split(/\s+/))
    .map((word) => {
      const english = englishFor(word);
      if (english.length > 0) {
        const forms = english.map(
          (term) =>
            `${term.split(" ").map(escaped).join("[^a-z0-9]+")}${ENGLISH_ENDING}`
        );
        return `(${[word, ...forms].join("|")})`;
      }
      const stem = singular(word);
      return stem === word ? escaped(stem) : `${escaped(stem)}s?`;
    });
  return {
    whole: `^${words.join("[^a-z0-9]+")}$`,
    words: words.map((word) => `(^|[^a-z0-9])${word}([^a-z0-9]|$)`),
  };
}

// How near a skill's name is to the query: 0 when it is the query, 1 when it
// holds every word, 2 otherwise. Few names are in Chinese, so there a skill
// that holds the words side by side counts as 1 too: 数据分析 is a subject, 数据
// and 分析 in two sentences may be anything.
export function nameDistance(query: string) {
  const { whole, words } = namePatterns(query);
  const isPhrase = HAN.test(query) && words.length > 1;
  return sql<number>`case
    when ${skillsTable.name} ~* ${whole} then 0
    when ${and(...words.map((word) => sql`${skillsTable.name} ~* ${word}`))} then 1
    ${isPhrase ? sql`when ${holds(searchWords(query).join(""))} then 1` : sql``}
    else 2
  end`;
}
