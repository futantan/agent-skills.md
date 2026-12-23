import { describe, expect, it } from "vitest";

import {
  COLLECTION_PATHS,
  COLLECTIONS,
  type CollectionRule,
  findCollection,
  matchesCollection,
  oneLine,
  pickCollectionSkills,
  repositoriesWithMore,
} from "./collections";

function skill(
  name: string,
  description: string,
  extra: {
    id?: string;
    repoId?: string;
    category?: string;
    tags?: string[];
  } = {}
) {
  const repoId = extra.repoId ?? "owner/repo";
  return {
    id: extra.id ?? `${repoId}/${name}`,
    repoId,
    name,
    description,
    category: extra.category ?? null,
    tags: extra.tags ?? [],
  };
}

const rule = (parts: Partial<CollectionRule>): CollectionRule => ({
  nameTerms: [],
  terms: [],
  ...parts,
});

describe("matchesCollection", () => {
  it("finds a term as a whole word, whatever its letter case", () => {
    const seo = rule({ terms: ["seo"] });
    expect(matchesCollection(skill("audit", "Run an SEO audit."), seo)).toBe(
      true
    );
    expect(
      matchesCollection(skill("guide", "Restaurants in Seoul."), seo)
    ).toBe(false);
    expect(matchesCollection(skill("guide", "Fix seos fast."), seo)).toBe(
      false
    );
  });

  it("finds a phrase across punctuation, only with its words adjacent", () => {
    const design = rule({ terms: ["ui design"] });
    expect(
      matchesCollection(skill("look", "UI/Design rules for apps."), design)
    ).toBe(true);
    expect(matchesCollection(skill("ui-design", "Rules."), design)).toBe(true);
    expect(
      matchesCollection(skill("look", "UI and API design rules."), design)
    ).toBe(false);
    expect(matchesCollection(skill("look", "A GUI design tool."), design)).toBe(
      false
    );
  });

  it("looks for name terms in the name only", () => {
    const trading = rule({ nameTerms: ["stock"] });
    expect(
      matchesCollection(skill("stock-analysis", "Reads tickers."), trading)
    ).toBe(true);
    expect(
      matchesCollection(skill("inventory", "Plan stock for a shop."), trading)
    ).toBe(false);
  });

  it("matches a tag or category exactly, without letter case", () => {
    const marketing = rule({ tags: ["seo"], categories: ["marketing"] });
    expect(
      matchesCollection(skill("a", "b", { tags: ["SEO"] }), marketing)
    ).toBe(true);
    expect(
      matchesCollection(skill("a", "b", { category: "Marketing" }), marketing)
    ).toBe(true);
    expect(
      matchesCollection(
        skill("a", "b", { tags: ["seo-tools"], category: "marketing-ops" }),
        marketing
      )
    ).toBe(false);
  });

  it("keeps out a skill with an excluded term, in the name or description", () => {
    const design = rule({ nameTerms: ["design"], exclude: ["api design"] });
    expect(matchesCollection(skill("design", "Visual rules."), design)).toBe(
      true
    );
    expect(matchesCollection(skill("api-design", "REST."), design)).toBe(false);
    expect(
      matchesCollection(skill("design", "Not for API design."), design)
    ).toBe(false);
    // "rapi design" does not hold the excluded phrase as whole words.
    expect(matchesCollection(skill("design", "Rapi design."), design)).toBe(
      true
    );
  });

  it("drops ids and repositories, and lets a pinned id through both", () => {
    const video = rule({
      terms: ["video"],
      exclude: ["internal"],
      drop: ["owner/repo/b"],
      dropRepos: ["product/app"],
      pin: ["product/app/keep", "owner/repo/quiet"],
    });
    const inProduct = { repoId: "product/app" };
    expect(matchesCollection(skill("a", "Cut video."), video)).toBe(true);
    expect(matchesCollection(skill("b", "Cut video."), video)).toBe(false);
    expect(matchesCollection(skill("c", "Cut video.", inProduct), video)).toBe(
      false
    );
    expect(
      matchesCollection(skill("keep", "Internal video.", inProduct), video)
    ).toBe(true);
    expect(matchesCollection(skill("quiet", "No terms."), video)).toBe(true);
  });
});

describe("the published rules", () => {
  const matches = (slug: string, name: string, description: string) =>
    matchesCollection(skill(name, description), findCollection(slug)!.rule);

  it("keep card games and cryptography out of trading", () => {
    expect(
      matches("trading", "backtest-runner", "Backtest a trading strategy.")
    ).toBe(true);
    expect(
      matches("trading", "deck-builder", "Build decks for a trading card game.")
    ).toBe(false);
    expect(
      matches("trading", "crypto-protocol-diagram", "Draw cryptographic flows.")
    ).toBe(false);
  });

  it("keep API, database and system design out of design", () => {
    expect(
      matches("design", "frontend-design", "Distinctive interfaces.")
    ).toBe(true);
    expect(
      matches("design", "api-design-principles", "REST and GraphQL API design.")
    ).toBe(false);
    expect(
      matches("design", "database-design", "Schema design and indexing.")
    ).toBe(false);
    expect(
      matches("design", "system-design", "Design system architecture.")
    ).toBe(false);
  });

  it("keep market research out of academic research", () => {
    expect(
      matches(
        "academic-research",
        "review",
        "Run a literature review on PubMed."
      )
    ).toBe(true);
    expect(
      matches(
        "academic-research",
        "market-research",
        "Conduct market research and competitive analysis."
      )
    ).toBe(false);
  });
});

function ranked(
  id: string,
  stars: number,
  copies = 0,
  repoUrl = `https://github.com/${id.split("/").slice(0, 2).join("/")}`
) {
  const [owner, repo, name] = id.split("/");
  return { id, name, repoId: `${owner}/${repo}`, repoUrl, stars, copies };
}

describe("pickCollectionSkills", () => {
  const ids = (skills: { id: string }[]) => skills.map(({ id }) => id);

  it("ranks by stars, then copies, then id, without reordering its input", () => {
    const input = [
      ranked("b/r/two", 10, 1),
      ranked("c/r/three", 10, 5),
      ranked("a/r/one", 10, 1),
      ranked("d/r/four", 99, 0),
    ];
    const before = ids(input);
    expect(ids(pickCollectionSkills(input))).toEqual([
      "d/r/four",
      "c/r/three",
      "a/r/one",
      "b/r/two",
    ]);
    expect(ids(input)).toEqual(before);
  });

  it("gives one repository a few rows, counting a renamed one once", () => {
    const sameUrl = "https://github.com/Big/New";
    const picked = pickCollectionSkills(
      [
        ranked("big/old/a", 50, 3, sameUrl),
        ranked("big/new/b", 50, 2, sameUrl.toLowerCase()),
        ranked("big/new/c", 50, 1, sameUrl),
        ranked("small/r/d", 5),
      ],
      { perRepository: 2 }
    );
    expect(ids(picked)).toEqual(["big/old/a", "big/new/b", "small/r/d"]);
  });

  it("lists a skill name once, from its most starred repository", () => {
    const picked = pickCollectionSkills(
      [
        ranked("copy/r/Frontend-Design", 20),
        ranked("first/r/frontend-design", 90),
        ranked("copy/r/other", 20),
        ranked("copy/r/third", 20),
      ],
      { perRepository: 2 }
    );
    // The duplicate does not use up one of its repository's two rows.
    expect(ids(picked)).toEqual([
      "first/r/frontend-design",
      "copy/r/other",
      "copy/r/third",
    ]);
  });

  it("cuts the list after the repository limit is applied", () => {
    const picked = pickCollectionSkills(
      [
        ranked("a/r/1", 9),
        ranked("a/r/2", 8),
        ranked("b/r/3", 7),
        ranked("c/r/4", 6),
      ],
      { perRepository: 1, limit: 2 }
    );
    expect(ids(picked)).toEqual(["a/r/1", "b/r/3"]);
  });
});

describe("repositoriesWithMore", () => {
  it("counts what the table leaves out per repository, largest first", () => {
    const matched = [
      ranked("a/r/1", 9),
      ranked("a/r/2", 9),
      ranked("a/r/3", 9),
      ranked("b/r/4", 5),
      ranked("b/r/5", 5),
      ranked("c/r/6", 1),
      // The same name as a shown skill: a copy, not one more skill.
      ranked("d/r/1", 0),
    ];
    const shown = [matched[0], matched[3]];
    expect(repositoriesWithMore(matched, shown, 5)).toEqual([
      { repoId: "a/r", count: 2 },
      { repoId: "b/r", count: 1 },
      { repoId: "c/r", count: 1 },
    ]);
    expect(repositoriesWithMore(matched, shown, 1)).toEqual([
      { repoId: "a/r", count: 2 },
    ]);
  });
});

describe("oneLine", () => {
  it("keeps the first sentence on one line", () => {
    expect(
      oneLine("Review Next.js 14 apps\nfor speed.  Use when asked to audit.")
    ).toBe("Review Next.js 14 apps for speed.");
    expect(oneLine("股票投资调研。当用户提到股票分析时使用。")).toBe(
      "股票投资调研。"
    );
  });

  it("cuts a long sentence at a word and marks the cut", () => {
    const words = Array.from({ length: 40 }, () => "word").join(" ");
    const line = oneLine(words);
    expect(line.endsWith("word…")).toBe(true);
    expect(line.length).toBeLessThanOrEqual(151);
  });

  it("shows nothing for a bare YAML block header and drops a stray quote", () => {
    expect(oneLine("|")).toBe("");
    expect(oneLine(">-")).toBe("");
    expect(oneLine("'Aggregate crypto news from 50+ sources,")).toBe(
      "Aggregate crypto news from 50+ sources,"
    );
    expect(oneLine('"Quoted in full."')).toBe('"Quoted in full."');
  });
});

describe("COLLECTIONS", () => {
  it("has unique URL-safe slugs and a path for each in the sitemap list", () => {
    const slugs = COLLECTIONS.map(({ slug }) => slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    for (const slug of slugs) {
      expect(slug).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
    }
    expect(COLLECTION_PATHS).toEqual([
      "/collections",
      ...slugs.map((slug) => `/collections/${slug}`),
    ]);
  });

  it("gives every collection a title and description that fit a search result", () => {
    for (const { slug, title, description, intro } of COLLECTIONS) {
      expect(title.length, slug).toBeLessThanOrEqual(60);
      expect(description.length, slug).toBeGreaterThan(100);
      expect(description.length, slug).toBeLessThanOrEqual(160);
      expect(intro.length, slug).toBeGreaterThan(150);
    }
  });

  it("names skills and repositories by id in its hand-made lists", () => {
    for (const { slug, rule } of COLLECTIONS) {
      for (const id of [...(rule.pin ?? []), ...(rule.drop ?? [])]) {
        expect(id.split("/").length, `${slug}: ${id}`).toBeGreaterThanOrEqual(
          3
        );
      }
      for (const repoId of rule.dropRepos ?? []) {
        expect(repoId.split("/").length, `${slug}: ${repoId}`).toBe(2);
      }
    }
  });
});
