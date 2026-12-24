import { describe, expect, it } from "vitest";

import { hashBody } from "./hash-body";
import provenSkills from "./proven-skills.json";
import {
  MAX_INDEXABLE,
  countWords,
  currentNameIds,
  descriptionTemplate,
  isGeneratedDescription,
  rankCandidates,
  selectIndexable,
  stripFrontmatter,
  withRepositoryCounts,
  type SkillBody,
  type SkillRow,
} from "./skill-selection";

const DESCRIPTION = "A description that is comfortably over forty characters.";
const LONG_BODY = Array.from({ length: 200 }, (_, i) => `word${i}`).join(" ");

let nextId = 0;

function skill(overrides: Partial<SkillRow> = {}): SkillRow {
  nextId += 1;
  return {
    id: `owner/repo/skill-${nextId}`,
    repoId: "owner/repo",
    repoUrl: `https://github.com/${overrides.repoId ?? "owner/repo"}`,
    name: `skill-${nextId}`,
    // Not a word of the name: a description that differs from its
    // neighbours only by the name is a template.
    description: `${DESCRIPTION} n${nextId}`,
    createdAt: new Date("2026-01-01T00:00:00Z"),
    stars: 5000,
    forks: 10,
    indexable: false,
    githubCreatedAt: null,
    goneAt: null,
    ...overrides,
  };
}

function body(text: string): SkillBody {
  return { hash: hashBody(text), words: countWords(text) };
}

const ids = (rows: SkillRow[]) => rows.map((row) => row.id);

describe("rankCandidates", () => {
  it("picks the primary by stars, then forks, then oldest, then id", () => {
    const shared = { name: "shared", description: DESCRIPTION };
    const stars = skill({ ...shared, id: "a/stars/x", stars: 9000 });
    const forks = skill({ ...shared, id: "b/forks/x", stars: 2000, forks: 99 });
    const oldest = skill({
      ...shared,
      id: "c/oldest/x",
      stars: 2000,
      createdAt: new Date("2025-01-01T00:00:00Z"),
    });
    const idB = skill({ ...shared, id: "e/id/x", stars: 2000 });
    const idA = skill({ ...shared, id: "d/id/x", stars: 2000 });

    const all = [idB, idA, oldest, forks, stars];
    expect(ids(rankCandidates(all).candidates)).toEqual([stars.id]);
    expect(ids(rankCandidates(all.slice(0, 4)).candidates)).toEqual([forks.id]);
    expect(ids(rankCandidates(all.slice(0, 3)).candidates)).toEqual([
      oldest.id,
    ]);
    expect(ids(rankCandidates(all.slice(0, 2)).candidates)).toEqual([idA.id]);
  });

  it("groups by lowercased name and trimmed description", () => {
    const primary = skill({
      name: "Review",
      description: DESCRIPTION,
      stars: 9000,
    });
    const copy = skill({
      name: "review",
      description: `  ${DESCRIPTION}\n`,
      stars: 2000,
    });
    const other = skill({
      name: "review",
      description: `${DESCRIPTION} Other.`,
    });

    const { candidates, primaryOf } = rankCandidates([copy, other, primary]);

    expect(ids(candidates)).toEqual([primary.id, other.id]);
    expect(primaryOf.get(copy.id)).toBe(primary.id);
    expect(primaryOf.has(primary.id)).toBe(false);
  });

  it("takes two names with one description in one repository for one skill", () => {
    const shared = { description: DESCRIPTION, repoId: "ruvnet/ruflo" };
    const first = skill({ ...shared, id: "ruvnet/ruflo/AgentDB Advanced" });
    const twin = skill({ ...shared, id: "ruvnet/ruflo/agentdb-advanced" });
    // The same description under another name elsewhere is another skill.
    const elsewhere = skill({ description: DESCRIPTION, repoId: "other/repo" });

    const { candidates, primaryOf } = rankCandidates([twin, elsewhere, first]);

    expect(ids(candidates).sort()).toEqual([elsewhere.id, first.id].sort());
    expect(primaryOf.get(twin.id)).toBe(first.id);
  });

  it("leaves out a description written by a generator", () => {
    const generated = skill({
      description:
        "Agent skill for code-analyzer - invoke with $agent-code-analyzer",
    });
    const written = skill({
      description: "Agent skill for reviewing pull requests against the ADRs.",
    });

    expect(ids(rankCandidates([generated, written]).candidates)).toEqual([
      written.id,
    ]);
    expect(ids(rankCandidates([generated], [generated.id]).candidates)).toEqual(
      [generated.id]
    );
    expect(
      isGeneratedDescription(
        "  agent skill for coder - invoke with $agent-coder\n"
      )
    ).toBe(true);
  });

  it("leaves out a description ten skills of a repository share but for their name", () => {
    const templated = (apps: string[], repoId = "owner/repo") =>
      apps.map((app) =>
        skill({
          repoId,
          id: `${repoId}/${app}-automation`,
          name: `${app}-automation`,
          description: `Automate ${app.replace("-", " ")} tasks via Rube MCP (Composio). Always search tools first.`,
        })
      );
    const apps =
      "ably abstract airtable asana bitly box calendly canva active-campaign";
    const nine = templated(apps.split(" "));
    const tenth = skill({
      id: "owner/repo/google-sheets-automation",
      name: "google-sheets-automation",
      description:
        "Automate GoogleSheets tasks via Rube MCP (Composio). Always search tools first.",
    });
    const written = skill({
      id: "owner/repo/ahrefs-automation",
      name: "ahrefs-automation",
      description:
        "Automate SEO research with Ahrefs: backlink profiles, keywords and rankings.",
    });
    const elsewhere = templated(["zoom"], "other/repo");

    expect(ids(rankCandidates([...nine, written]).candidates)).toHaveLength(10);
    expect(
      ids(rankCandidates([...nine, tenth, written, ...elsewhere]).candidates)
    ).toEqual([elsewhere[0].id, written.id]);
    expect(
      ids(rankCandidates([...nine, tenth], [tenth.id]).candidates)
    ).toEqual([tenth.id]);
    expect(
      descriptionTemplate("日本語-翻訳", "日本語 翻訳: このファイル")
    ).toBe("このファイル");
  });

  it("does not promote a copy when its primary fails a filter", () => {
    const primary = skill({ name: "x", description: DESCRIPTION, stars: 500 });
    const copy = skill({ name: "x", description: DESCRIPTION, stars: 100 });

    expect(rankCandidates([primary, copy]).candidates).toEqual([]);
  });

  it("requires repo stars of at least 1000", () => {
    const enough = skill({ stars: 1000 });
    const short = skill({ stars: 999 });

    expect(ids(rankCandidates([enough, short]).candidates)).toEqual([
      enough.id,
    ]);
  });

  it("requires a description of at least 40 characters", () => {
    const exact = skill({ description: "x".repeat(40) });
    const short = skill({ description: "x".repeat(39) });
    const padded = skill({ description: `  ${"y".repeat(39)}  ` });

    expect(ids(rankCandidates([exact, short, padded]).candidates)).toEqual([
      exact.id,
    ]);
  });

  it("caps each lowercased repo at 100, keeping the best ranked", () => {
    const rows = Array.from({ length: 101 }, (_, i) =>
      skill({
        repoId: i % 2 ? "Owner/Repo" : "owner/repo",
        id: `owner/repo/${String(i).padStart(3, "0")}`,
        forks: i,
      })
    );
    const elsewhere = skill({ repoId: "other/repo", forks: 0 });

    const { candidates } = rankCandidates([...rows, elsewhere]);

    expect(candidates).toHaveLength(101);
    expect(ids(candidates)).toContain(elsewhere.id);
    expect(ids(candidates)).not.toContain("owner/repo/000");
  });

  it("leaves out a skill gone upstream, and lets a living copy be the primary", () => {
    const gone = skill({ stars: 9000, goneAt: new Date("2026-12-24") });
    const copy = skill({ name: gone.name, description: gone.description });

    const { candidates, primaryOf } = rankCandidates([gone, copy]);

    expect(ids(candidates)).toEqual([copy.id]);
    expect(primaryOf.size).toBe(0);
  });

  it("keeps a proven skill that is gone upstream", () => {
    const gone = skill({ goneAt: new Date("2026-12-24") });

    expect(ids(rankCandidates([gone], [gone.id]).candidates)).toEqual([
      gone.id,
    ]);
  });

  it("returns candidates in ranked order", () => {
    const low = skill({ stars: 2000 });
    const high = skill({ stars: 3000 });

    expect(ids(rankCandidates([low, high]).candidates)).toEqual([
      high.id,
      low.id,
    ]);
  });
});

describe("renamed repositories", () => {
  // openclaw/openclaw was steipete/clawdis; both ids are stored, with one url.
  const url = "https://github.com/openclaw/openclaw";
  const shared = { name: "gog", description: DESCRIPTION, repoUrl: url };
  const oldName = skill({
    ...shared,
    id: "steipete/clawdis/gog",
    repoId: "steipete/clawdis",
    createdAt: new Date("2025-06-01T00:00:00Z"),
  });
  const currentName = skill({
    ...shared,
    id: "openclaw/openclaw/gog",
    repoId: "openclaw/openclaw",
    createdAt: new Date("2026-12-01T00:00:00Z"),
  });

  it("makes the copy under the current name the primary, though it is newer", () => {
    const { candidates, primaryOf } = rankCandidates([oldName, currentName]);

    expect(ids(candidates)).toEqual([currentName.id]);
    expect(primaryOf.get(oldName.id)).toBe(currentName.id);
  });

  it("takes another letter case for the current name, after GitHub's spelling", () => {
    const otherCase = skill({
      ...shared,
      id: "OpenClaw/OpenClaw/gog",
      repoId: "OpenClaw/OpenClaw",
      createdAt: new Date("2025-01-01T00:00:00Z"),
    });
    const olderOldName = {
      ...oldName,
      createdAt: new Date("2024-01-01T00:00:00Z"),
    };

    expect(ids(rankCandidates([olderOldName, otherCase]).candidates)).toEqual([
      otherCase.id,
    ]);
    // Older, but GitHub writes the name as currentName has it.
    expect(ids(rankCandidates([otherCase, currentName]).candidates)).toEqual([
      currentName.id,
    ]);
  });

  it("keeps the indexable one of two equals, but not under an old name", () => {
    const otherCase = skill({
      ...shared,
      id: "OpenClaw/OpenClaw/gog",
      repoId: "OpenClaw/OpenClaw",
      createdAt: new Date("2027-01-01T00:00:00Z"),
      indexable: true,
    });
    const indexableOldName = { ...oldName, indexable: true };

    expect(ids(rankCandidates([currentName, otherCase]).candidates)).toEqual([
      otherCase.id,
    ]);
    expect(
      ids(rankCandidates([indexableOldName, currentName]).candidates)
    ).toEqual([currentName.id]);
  });

  it("still ranks a more starred repository first", () => {
    const elsewhere = skill({
      name: "gog",
      description: DESCRIPTION,
      stars: 9000,
    });
    const indexableCurrentName = { ...currentName, indexable: true };

    expect(
      ids(rankCandidates([oldName, indexableCurrentName, elsewhere]).candidates)
    ).toEqual([elsewhere.id]);
  });

  it("gives the ids of one repository its highest counts", () => {
    const stale = { ...oldName, stars: 6000, forks: 3 };
    const fresh = { ...currentName, stars: 5900, forks: 40 };
    const other = skill({ stars: 10, forks: 1 });
    const counted = withRepositoryCounts([stale, fresh, other]);

    expect(counted.map(({ stars, forks }) => [stars, forks])).toEqual([
      [6000, 40],
      [6000, 40],
      [10, 1],
    ]);
    // Without it the stale count would keep the old name first.
    expect(ids(rankCandidates([stale, fresh]).candidates)).toEqual([stale.id]);
    expect(ids(rankCandidates(counted.slice(0, 2)).candidates)).toEqual([
      fresh.id,
    ]);
  });

  it("maps recorded ids to the same skill under the current name", () => {
    const unmoved = skill({
      ...shared,
      id: "steipete/clawdis/bird",
      repoId: "steipete/clawdis",
      name: "bird",
    });
    const rows = [oldName, currentName, unmoved];

    expect(
      currentNameIds([oldName.id, unmoved.id, currentName.id, "gone/x/y"], rows)
    ).toEqual([currentName.id, unmoved.id, "gone/x/y"]);
  });
});

describe("selectIndexable", () => {
  it("drops candidates without a body or under 200 words", () => {
    const missing = skill();
    const short = skill();
    const exact = skill();
    const bodies = new Map([
      [short.id, body(LONG_BODY.split(" ").slice(0, 199).join(" "))],
      [exact.id, body(LONG_BODY)],
    ]);

    const result = selectIndexable([missing, short, exact], new Map(), bodies);

    expect(result.selected).toEqual([exact.id]);
    expect(result.dropped).toEqual({
      noBody: [missing.id],
      tooShort: [short.id],
      duplicateBody: [],
      overCap: [],
    });
  });

  it("drops an exact body duplicate of a higher ranked candidate", () => {
    const first = skill();
    const second = skill();
    const third = skill();
    const bodies = new Map([
      [first.id, body(LONG_BODY)],
      [second.id, body(LONG_BODY)],
      [third.id, body(`${LONG_BODY} different`)],
    ]);

    const result = selectIndexable([first, second, third], new Map(), bodies);

    expect(result.selected).toEqual([first.id, third.id]);
    expect(result.dropped.duplicateBody).toEqual([second.id]);
  });

  it("keeps the top 5,000 by rank", () => {
    const candidates = Array.from({ length: MAX_INDEXABLE + 2 }, () => skill());
    const bodies = new Map(
      candidates.map((row) => [row.id, body(`${LONG_BODY} ${row.id}`)])
    );

    const result = selectIndexable(candidates, new Map(), bodies);

    expect(MAX_INDEXABLE).toBe(5000);
    expect(result.selected).toEqual(ids(candidates).slice(0, MAX_INDEXABLE));
    expect(result.dropped.overCap).toEqual(
      ids(candidates).slice(MAX_INDEXABLE)
    );
  });

  it("points copies of a selected primary at it, and nothing else", () => {
    const selected = skill();
    const unselected = skill();
    const primaryOf = new Map([
      ["copy/of/selected", selected.id],
      ["copy/of/unselected", unselected.id],
    ]);

    const result = selectIndexable(
      [selected, unselected],
      primaryOf,
      new Map([[selected.id, body(LONG_BODY)]])
    );

    expect(result.canonical).toEqual(
      new Map([["copy/of/selected", selected.id]])
    );
  });

  it("never gives a body duplicate a canonical", () => {
    const first = skill();
    const second = skill();
    const primaryOf = new Map([["copy/of/second", second.id]]);
    const bodies = new Map([
      [first.id, body(LONG_BODY)],
      [second.id, body(LONG_BODY)],
    ]);

    const result = selectIndexable([first, second], primaryOf, bodies);

    expect(result.canonical.size).toBe(0);
    expect(result.canonical.has(second.id)).toBe(false);
  });

  it("is never indexable and canonical on the same skill", () => {
    const a = skill();
    const b = skill();
    const primaryOf = new Map([["copy", a.id]]);
    const bodies = new Map([
      [a.id, body(LONG_BODY)],
      [b.id, body(`${LONG_BODY} b`)],
    ]);

    const result = selectIndexable([a, b], primaryOf, bodies);

    const overlap = result.selected.filter((id) => result.canonical.has(id));
    expect(overlap).toEqual([]);
  });
});

describe("new repositories", () => {
  const daysAgo = (days: number) => new Date(Date.now() - days * 86_400_000);

  it("skips the star floor for 90 days after a repository was created", () => {
    const inside = skill({ stars: 120, githubCreatedAt: daysAgo(89.9) });
    const outside = skill({ stars: 120, githubCreatedAt: daysAgo(90.1) });
    const notReviewed = skill({ stars: 120 });

    expect(
      ids(rankCandidates([inside, outside, notReviewed]).candidates)
    ).toEqual([inside.id]);
  });

  it("still asks for a description worth reading", () => {
    const short = skill({ description: "short", githubCreatedAt: daysAgo(3) });

    expect(rankCandidates([short]).candidates).toEqual([]);
  });

  it("ranks after the proven skills and before the most starred ones", () => {
    const starred = skill({ stars: 90000 });
    const fresh = skill({ stars: 120, githubCreatedAt: daysAgo(3) });
    const proven = skill({ stars: 5 });

    expect(
      ids(rankCandidates([starred, fresh, proven], [proven.id]).candidates)
    ).toEqual([proven.id, fresh.id, starred.id]);
  });

  it("does not take the page of a skill it copied", () => {
    const original = skill({ name: "pdf", description: DESCRIPTION });
    const copy = skill({
      name: "pdf",
      description: DESCRIPTION,
      stars: 120,
      githubCreatedAt: daysAgo(3),
    });
    // The same file under a description of its own.
    const reworded = skill({ stars: 120, githubCreatedAt: daysAgo(3) });

    const { candidates, primaryOf } = rankCandidates([
      copy,
      reworded,
      original,
    ]);
    expect(primaryOf.get(copy.id)).toBe(original.id);

    const { selected } = selectIndexable(
      candidates,
      primaryOf,
      new Map([original, copy, reworded].map(({ id }) => [id, body(LONG_BODY)]))
    );
    expect(selected).toEqual([original.id]);
  });

  it("gets at most five pages, and keeps the ones it has", () => {
    const rows = Array.from({ length: 8 }, (_, index) =>
      skill({
        stars: 120,
        githubCreatedAt: daysAgo(3),
        indexable: index >= 6,
      })
    );
    const bodies = new Map(
      rows.map(({ id }) => [id, body(`${LONG_BODY} ${id}`)])
    );

    const { candidates, primaryOf } = rankCandidates(rows);
    const { selected } = selectIndexable(candidates, primaryOf, bodies);

    expect(selected).toHaveLength(5);
    expect(selected).toEqual(expect.arrayContaining(ids(rows.slice(6))));
  });
});

describe("body helpers", () => {
  it("strips frontmatter, including CRLF files", () => {
    expect(stripFrontmatter("---\nname: x\n---\n\n# Title\n")).toBe("# Title");
    expect(stripFrontmatter("---\r\nname: x\r\n---\r\nBody")).toBe("Body");
  });

  it("leaves files without frontmatter alone", () => {
    expect(stripFrontmatter("# Title\n---\nmore")).toBe("# Title\n---\nmore");
  });

  it("treats an unterminated frontmatter block as body", () => {
    expect(stripFrontmatter("---\nname: x\nBody")).toBe("---\nname: x\nBody");
  });

  it("counts whitespace separated words", () => {
    expect(countWords("  one two\n\nthree\t four ")).toBe(4);
    expect(countWords("   ")).toBe(0);
  });

  it("hashes to the same value only for identical bodies", () => {
    expect(hashBody("a")).toBe(hashBody("a"));
    expect(hashBody("a")).not.toBe(hashBody("b"));
    expect(hashBody("a")).toMatch(/^[0-9a-f]{64}$/);
  });
});

describe("proven skills", () => {
  const shared = { name: "shared", description: DESCRIPTION };

  it("makes a proven skill a candidate despite stars and description", () => {
    const lowStars = skill({ stars: 3 });
    const shortDescription = skill({ description: "short" });

    const { candidates } = rankCandidates(
      [lowStars, shortDescription],
      [lowStars.id, shortDescription.id]
    );

    expect(ids(candidates)).toEqual([shortDescription.id, lowStars.id]);
  });

  it("makes a proven skill the primary of its group", () => {
    const popular = skill({ ...shared, stars: 90000 });
    const proven = skill({ ...shared, stars: 3 });

    const { candidates, primaryOf } = rankCandidates(
      [popular, proven],
      [proven.id]
    );

    expect(ids(candidates)).toEqual([proven.id]);
    expect(primaryOf.get(popular.id)).toBe(proven.id);
  });

  it("breaks ties between proven twins by the ordinary ranking", () => {
    const low = skill({ ...shared, stars: 3 });
    const high = skill({ ...shared, stars: 90000 });

    for (const proven of [
      [low.id, high.id],
      [high.id, low.id],
    ]) {
      const { candidates, primaryOf } = rankCandidates([low, high], proven);

      expect(ids(candidates)).toEqual([high.id]);
      expect(primaryOf.get(low.id)).toBe(high.id);
    }
  });

  it("orders proven skills by the ordinary ranking, not list position", () => {
    const low = skill({ stars: 3 });
    const high = skill({ stars: 90000 });

    const { candidates } = rankCandidates([low, high], [low.id, high.id]);

    expect(ids(candidates)).toEqual([high.id, low.id]);
  });

  it("keeps the proven list sorted, so it carries no ranking", () => {
    expect(provenSkills).toEqual([...new Set(provenSkills)].sort());
  });

  it("ranks proven skills ahead of the repo limit and the cap", () => {
    const rows = Array.from({ length: 101 }, () =>
      skill({ repoId: "owner/big", stars: 9000 })
    );
    const proven = skill({ repoId: "owner/big", stars: 5 });

    const { candidates } = rankCandidates([...rows, proven], [proven.id]);

    expect(candidates).toHaveLength(100);
    expect(candidates[0].id).toBe(proven.id);
  });

  it("keeps a proven skill with a short body or a duplicate body", () => {
    const first = skill();
    const short = skill();
    const duplicate = skill();
    const ordinary = skill();
    const sameBody = body(LONG_BODY);

    const { selected, dropped } = selectIndexable(
      [first, short, duplicate, ordinary],
      new Map(),
      new Map([
        [first.id, sameBody],
        [short.id, body("only a few words")],
        [duplicate.id, sameBody],
        [ordinary.id, sameBody],
      ]),
      [first.id, short.id, duplicate.id]
    );

    expect(selected).toEqual([first.id, short.id, duplicate.id]);
    expect(dropped.duplicateBody).toEqual([ordinary.id]);
  });

  it("still drops a proven skill whose body is empty", () => {
    const empty = skill();

    const { selected, dropped } = selectIndexable(
      [empty],
      new Map(),
      new Map([[empty.id, body("")]]),
      [empty.id]
    );

    expect(selected).toEqual([]);
    expect(dropped.tooShort).toEqual([empty.id]);
  });
});
