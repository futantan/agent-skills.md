import { describe, expect, it } from "vitest";

import {
  authorAvatarUrl,
  authorCardMarkdown,
  authorCardPath,
  authorCardStats,
  authorDescription,
  authorDisplayName,
  authorImagePath,
  authorPageIndexable,
  authorPath,
  authorRank,
  authorShareLinks,
  authorShareText,
  authorTitle,
  authorTotals,
  avatarAtSize,
  buildAuthorCardSvg,
  buildAuthorLeaderboard,
  firstSkillsByRepository,
  headlineRank,
  leaderboardPage,
  listAuthorRepositories,
  ownsRepository,
  pickTopSkills,
  skillsOfListedRepositories,
  rankText,
  summarizeCopies,
} from "./author-showcase";

const repo = (
  id: string,
  stars: number,
  skillCount: number,
  { url = `https://github.com/${id}`, indexableCount = 0 } = {}
) => ({ id, url, stars, skillCount, indexableCount });

describe("author paths", () => {
  it("encodes the slug once for the page, the card and the image", () => {
    expect(authorPath("obra")).toBe("/authors/obra");
    expect(authorPath("a b")).toBe("/authors/a%20b");
    expect(authorCardPath("obra")).toBe("/authors/obra/card.svg");
    expect(authorImagePath("obra")).toBe("/authors/obra/opengraph-image");
  });
});

describe("authorPageIndexable", () => {
  it("needs three skills with a full page", () => {
    expect(authorPageIndexable(0)).toBe(false);
    expect(authorPageIndexable(2)).toBe(false);
    expect(authorPageIndexable(3)).toBe(true);
    expect(authorPageIndexable(120)).toBe(true);
  });
});

describe("authorDisplayName", () => {
  it("falls back to the slug for a missing name or a bare URL", () => {
    expect(authorDisplayName(" Jesse ", "obra")).toBe("Jesse");
    expect(authorDisplayName(null, "obra")).toBe("obra");
    expect(authorDisplayName("  ", "obra")).toBe("obra");
    expect(authorDisplayName("https://github.com/obra", "obra")).toBe("obra");
    expect(authorDisplayName("github.com/obra", "obra")).toBe("obra");
    expect(authorDisplayName("oss@arize.com", "arize-ai")).toBe("arize-ai");
  });

  // Names as production stores them.
  it.each([
    ["yamapan (https://github.com/aktsmm)", "yamapan"],
    ["Jonathan Delgado <hi@jon.soy> (https://jon.soy)", "Jonathan Delgado"],
    ["Steve | https://whop.com/@stevecooks", "Steve"],
    ["[Ben Sabic](https://bensabic.ca)", "Ben Sabic"],
    ["Stanislav [MADTeacher] Chernyshev", "Stanislav [MADTeacher] Chernyshev"],
    ["老牛", "老牛"],
  ])("takes the name out of %j", (stored, shown) => {
    expect(authorDisplayName(stored, "someone")).toBe(shown);
  });
});

describe("avatars", () => {
  it("takes the avatar of a repository the author owns", () => {
    expect(
      authorAvatarUrl("obra", [
        { url: "https://github.com/other/repo", ownerAvatarUrl: "other.png" },
        { url: "https://github.com/Obra/repo", ownerAvatarUrl: null },
        { url: "https://github.com/obra/two", ownerAvatarUrl: "obra.png" },
      ])
    ).toBe("obra.png");
  });

  it("asks GitHub by login when the author owns no repository here", () => {
    expect(
      authorAvatarUrl("nvidia", [
        { url: "https://github.com/other/repo", ownerAvatarUrl: "other.png" },
      ])
    ).toBe("https://github.com/nvidia.png");
  });

  it("sizes the two addresses GitHub serves and refuses any other", () => {
    expect(
      avatarAtSize("https://avatars.githubusercontent.com/u/1?v=4", 96)
    ).toBe("https://avatars.githubusercontent.com/u/1?v=4&s=96");
    expect(avatarAtSize("https://github.com/obra.png", 96)).toBe(
      "https://github.com/obra.png?size=96"
    );
    expect(avatarAtSize("https://github.com/obra/repo", 96)).toBeNull();
    expect(avatarAtSize("http://github.com/obra.png", 96)).toBeNull();
    expect(avatarAtSize("https://example.com/a.png", 96)).toBeNull();
    expect(avatarAtSize("not a url", 96)).toBeNull();
  });
});

describe("listAuthorRepositories", () => {
  it("owns a repository by the account GitHub lists it under today", () => {
    expect(ownsRepository("obra", "https://github.com/Obra/superpowers")).toBe(
      true
    );
    // Stored as steipete/clawdis, moved to another account.
    expect(
      ownsRepository("steipete", "https://github.com/openclaw/openclaw")
    ).toBe(false);
  });

  it("lists a renamed repository once, own repositories first, by stars", () => {
    const listed = listAuthorRepositories("a", [
      repo("b/borrowed", 900, 1),
      repo("a/old-name", 50, 4, { url: "https://github.com/a/new-name" }),
      repo("a/new-name", 60, 4, { url: "https://github.com/a/new-name" }),
      repo("a/small", 5, 2),
      repo("a/big", 70, 1),
    ]);

    expect(listed.map(({ id, owned }) => [id, owned])).toEqual([
      ["a/big", true],
      ["a/new-name", true],
      ["a/small", true],
      ["b/borrowed", false],
    ]);
  });

  it("lists a repository under the id that holds its full pages", () => {
    const url = "https://github.com/a/new-name";
    const [moved, split] = [
      // Renamed: the old id keeps every row, the new one the full pages.
      [
        repo("a/old-name", 50, 105, { url }),
        repo("a/new-name", 60, 6, { url, indexableCount: 6 }),
      ],
      // Full pages under both ids.
      [
        repo("a/old-name", 50, 40, { url, indexableCount: 5 }),
        repo("a/new-name", 60, 30, { url, indexableCount: 2 }),
      ],
    ].map((rows) => listAuthorRepositories("a", rows));

    expect(moved).toEqual([
      {
        ...repo("a/new-name", 60, 105, { url, indexableCount: 6 }),
        owned: true,
      },
    ]);
    expect(split).toEqual([
      {
        ...repo("a/old-name", 50, 40, { url, indexableCount: 7 }),
        owned: true,
      },
    ]);
  });
});

describe("authorTotals", () => {
  it("adds up skills everywhere and stars only where the author owns", () => {
    const totals = authorTotals(
      listAuthorRepositories("a", [
        repo("a/one", 100, 3, { indexableCount: 2 }),
        repo("a/two", 20, 1),
        repo("b/borrowed", 9000, 5, { indexableCount: 1 }),
      ])
    );

    expect(totals).toEqual({
      skills: 9,
      indexableSkills: 3,
      repositories: 3,
      stars: 120,
    });
  });

  it("is all zero for no repository", () => {
    expect(authorTotals([])).toEqual({
      skills: 0,
      indexableSkills: 0,
      repositories: 0,
      stars: 0,
    });
  });
});

const row = (
  slug: string,
  id: string,
  stars: number,
  skillCount: number,
  indexableCount = 0,
  url = `https://github.com/${id}`
) => ({
  slug,
  id,
  url,
  ownerAvatarUrl: `https://avatars.githubusercontent.com/u/${id.length}?v=4`,
  stars,
  skillCount,
  indexableCount,
});

const board = buildAuthorLeaderboard(
  [
    { slug: "small", name: null },
    { slug: "big", name: "Big Co" },
    { slug: "guest", name: "https://github.com/guest" },
    { slug: "twin", name: "twin" },
    { slug: "many", name: "many" },
  ],
  [
    row("small", "small/one", 10, 2),
    row("big", "big/one", 500, 3, 2),
    row("big", "big/two", 100, 1),
    // Credited in someone else's repository: no stars of their own.
    row("guest", "big/one", 500, 4, 1),
    row("twin", "twin/one", 10, 1, 1),
    // The same repository under two ids.
    row("many", "many/old", 0, 9, 3, "https://github.com/many/new"),
    row("many", "many/new", 0, 9, 0, "https://github.com/many/new"),
  ]
);

describe("buildAuthorLeaderboard", () => {
  it("orders by stars, then skills, then slug", () => {
    expect(board.map(({ slug }) => slug)).toEqual([
      "big",
      "small",
      "twin",
      "many",
      "guest",
    ]);
  });

  it("totals each author as their page does", () => {
    expect(board[0]).toEqual({
      slug: "big",
      name: "Big Co",
      avatarUrl: "https://avatars.githubusercontent.com/u/7?v=4",
      skillCount: 4,
      indexableCount: 2,
      repositoryCount: 2,
      stars: 600,
    });
    expect(board.find(({ slug }) => slug === "guest")).toMatchObject({
      name: "guest",
      avatarUrl: "https://github.com/guest.png",
      skillCount: 4,
      stars: 0,
    });
  });

  it("counts a renamed repository once but its indexable skills under every id", () => {
    expect(board.find(({ slug }) => slug === "many")).toMatchObject({
      skillCount: 9,
      repositoryCount: 1,
      indexableCount: 3,
    });
  });
});

describe("authorRank", () => {
  it("places an author by stars and by skills", () => {
    expect(authorRank(board, "big")).toEqual({
      authors: 5,
      byStars: 1,
      bySkills: 2,
    });
  });

  it("shares a place between equal authors and skips the next", () => {
    expect(authorRank(board, "small")?.byStars).toBe(2);
    expect(authorRank(board, "twin")?.byStars).toBe(2);
    expect(authorRank(board, "big")?.bySkills).toBe(2);
    expect(authorRank(board, "guest")?.bySkills).toBe(2);
    expect(authorRank(board, "small")?.bySkills).toBe(4);
  });

  it("gives no star rank without a star, and none at all off the board", () => {
    expect(authorRank(board, "many")).toEqual({
      authors: 5,
      byStars: null,
      bySkills: 1,
    });
    expect(authorRank(board, "nobody")).toBeNull();
  });
});

describe("headlineRank and rankText", () => {
  it("leads with stars and falls back to skills", () => {
    expect(headlineRank(authorRank(board, "big"))).toEqual({
      place: 1,
      authors: 5,
      by: "stars",
    });
    expect(headlineRank(authorRank(board, "many"))).toEqual({
      place: 1,
      authors: 5,
      by: "skills",
    });
    expect(headlineRank(null)).toBeNull();
  });

  it("groups thousands", () => {
    expect(rankText({ authors: 4405, byStars: 1234, bySkills: 7 })).toBe(
      "#1,234 of 4,405 by stars"
    );
    expect(rankText({ authors: 4405, byStars: null, bySkills: 7 })).toBe(
      "#7 of 4,405 by skills"
    );
    expect(rankText(null)).toBeNull();
  });
});

describe("leaderboardPage", () => {
  it("lists authors with an indexable skill first, each part by stars", () => {
    const { authors, total } = leaderboardPage(board, 1, 10);

    expect(total).toBe(5);
    expect(authors.map(({ slug, starRank }) => [slug, starRank])).toEqual([
      ["big", 1],
      ["twin", 2],
      ["many", null],
      ["guest", null],
      ["small", 2],
    ]);
  });

  it("cuts pages from that order and is empty past the end", () => {
    expect(
      leaderboardPage(board, 2, 2).authors.map(({ slug }) => slug)
    ).toEqual(["many", "guest"]);
    expect(
      leaderboardPage(board, 3, 2).authors.map(({ slug }) => slug)
    ).toEqual(["small"]);
    expect(leaderboardPage(board, 4, 2).authors).toEqual([]);
  });
});

describe("summarizeCopies", () => {
  const copy = (
    originalId: string,
    repoId: string,
    stars: number,
    repoUrl = `https://github.com/${repoId}`
  ) => ({ originalId, repoId, repoUrl, stars });

  it("counts other repositories once each and leaves out the author's own", () => {
    const copies = summarizeCopies("a", [
      copy("a/r/pdf", "x/one", 10),
      copy("a/r/docx", "x/one", 10),
      copy("a/r/pdf", "y/two", 300),
      // The author's own second repository and a renamed one of theirs.
      copy("a/r/pdf", "a/mirror", 5),
      copy("a/r/pdf", "old/name", 5, "https://github.com/a/renamed"),
      // One GitHub repository stored under two ids.
      copy("a/r/pdf", "z/old", 40, "https://github.com/z/new"),
      copy("a/r/pdf", "z/new", 42, "https://github.com/z/new"),
    ]);

    expect(copies.repositoryCount).toBe(3);
    expect(copies.skillCount).toBe(2);
    expect(copies.bySkill).toEqual({ "a/r/pdf": 3, "a/r/docx": 1 });
    expect(copies.repositories).toEqual([
      { id: "y/two", stars: 300, skillCount: 1 },
      { id: "z/new", stars: 42, skillCount: 1 },
      { id: "x/one", stars: 10, skillCount: 2 },
    ]);
  });

  it("is empty without copies", () => {
    expect(summarizeCopies("a", [])).toEqual({
      repositoryCount: 0,
      skillCount: 0,
      bySkill: {},
      repositories: [],
    });
  });
});

describe("skillsOfListedRepositories", () => {
  const skill = (id: string, indexable: boolean) => {
    const [owner, name, skillName] = id.split("/");
    return { id, repoId: `${owner}/${name}`, name: skillName, indexable };
  };
  const listedIdOf = new Map([
    ["a/new", "a/new"],
    ["a/old", "a/new"],
    ["a/other", "a/other"],
  ]);

  it("gathers a repository's skills under its listed id, each name once", () => {
    const listed = skillsOfListedRepositories(
      [
        skill("a/old/moved", true),
        skill("a/new/kept", true),
        // The full page of this name is under the old id.
        skill("a/new/moved", false),
        skill("a/new/plain", false),
        // Repeats a skill of the listed id.
        skill("a/old/plain", false),
        // Only the old id has it.
        skill("a/old/left-behind", false),
        skill("a/other/plain", false),
        // Its repository is not the author's.
        skill("b/gone/ghost", true),
      ],
      listedIdOf
    );

    expect(listed.map(({ id, repoId }) => [id, repoId])).toEqual([
      ["a/old/moved", "a/new"],
      ["a/new/kept", "a/new"],
      ["a/new/plain", "a/new"],
      ["a/old/left-behind", "a/new"],
      ["a/other/plain", "a/other"],
    ]);
  });

  it("keeps every full page, also two of one name", () => {
    const listed = skillsOfListedRepositories(
      [skill("a/new/twin", true), skill("a/old/twin", true)],
      listedIdOf
    );

    expect(listed.map(({ id }) => id)).toEqual(["a/new/twin", "a/old/twin"]);
  });
});

describe("pickTopSkills", () => {
  const skill = (id: string, indexable: boolean) => {
    const [owner, name, skillName] = id.split("/");
    return { id, repoId: `${owner}/${name}`, name: skillName, indexable };
  };
  const repositories = [
    { id: "a/big", stars: 900 },
    { id: "a/small", stars: 10 },
  ];

  it("puts full pages first, then copies, then stars, then the name", () => {
    const top = pickTopSkills(
      [
        skill("a/big/zeta", false),
        skill("a/small/copied", true),
        skill("a/big/beta", true),
        skill("a/big/alpha", true),
        skill("a/small/plain", true),
        // Its repository is not listed: a second id of a renamed one.
        skill("a/gone/ghost", true),
      ],
      repositories,
      { "a/small/copied": 4, "a/big/zeta": 99 },
      5
    );

    expect(top.map(({ id }) => id)).toEqual([
      "a/small/copied",
      "a/big/alpha",
      "a/big/beta",
      "a/small/plain",
      "a/big/zeta",
    ]);
  });

  it("stops at the limit", () => {
    expect(
      pickTopSkills(
        [skill("a/big/one", true), skill("a/big/two", true)],
        repositories,
        {},
        1
      )
    ).toHaveLength(1);
  });
});

describe("firstSkillsByRepository", () => {
  it("keeps the first skills of each repository in the order given", () => {
    const skills = ["a/r/1", "b/r/1", "a/r/2", "a/r/3"].map((id) => ({
      id,
      repoId: id.slice(0, 3),
      name: id,
      indexable: true,
    }));
    const first = firstSkillsByRepository(skills, 2);

    expect(first.get("a/r")?.map(({ id }) => id)).toEqual(["a/r/1", "a/r/2"]);
    expect(first.get("b/r")?.map(({ id }) => id)).toEqual(["b/r/1"]);
  });
});

const totals = { skills: 333, indexableSkills: 120, repositories: 9, stars: 0 };
const starred = { ...totals, stars: 481296 };

describe("author texts", () => {
  it.each([
    // The handle is there only where the name does not say it.
    ["anthropics", "anthropics", "anthropics skills: 333 agent skills"],
    ["Uniswap", "uniswap", "Uniswap skills: 333 agent skills"],
    [
      "Black Forest Labs",
      "black-forest-labs",
      "Black Forest Labs skills: 333 agent skills",
    ],
    [
      "Matt Pocock",
      "mattpocock",
      "Matt Pocock skills (mattpocock): 333 agent skills",
    ],
    ["老牛", "openclaw", "老牛 skills (openclaw): 333 agent skills"],
    [
      "web-quality-skills",
      "web-quality-skills",
      "web-quality-skills: 333 agent skills",
    ],
    // Too long for a search result: the count goes, then the handle.
    [
      "Dzaleka Digital Heritage Team",
      "dzaleka-connect",
      "Dzaleka Digital Heritage Team skills (dzaleka-connect)",
    ],
    [
      "Based on Geoffrey Huntley's Ralph technique",
      "agrimsingh",
      "Based on Geoffrey Huntley's Ralph technique skills",
    ],
  ])("titles the page of %j (%s)", (name, slug, title) => {
    expect(authorTitle({ name, slug, totals })).toBe(title);
  });

  it("builds the share text from the real numbers", () => {
    expect(authorShareText({ name: "anthropics", totals })).toBe(
      "333 agent skills by anthropics on Agent-Skills.md"
    );
    expect(
      authorShareText({ name: "solo", totals: { ...totals, skills: 1 } })
    ).toBe("1 agent skill by solo on Agent-Skills.md");
  });

  it("mentions stars in the description only when there are some", () => {
    expect(authorDescription({ name: "anthropics", totals: starred })).toBe(
      "333 agent skills by anthropics in 9 repositories on GitHub with 481,296 stars. See the top skills, read each SKILL.md and install with one command."
    );
    expect(
      authorDescription({
        name: "solo",
        totals: { ...totals, skills: 1, repositories: 1 },
      })
    ).toBe(
      "1 agent skill by solo in 1 repository on GitHub. See the top skills, read each SKILL.md and install with one command."
    );
  });

  it("keeps a long description inside a search snippet", () => {
    const description = authorDescription({
      name: "an author with a very long display name ".repeat(3).trim(),
      totals: starred,
    });
    expect(description.length).toBeLessThanOrEqual(161);
    expect(description.endsWith("…")).toBe(true);
  });
});

describe("authorShareLinks", () => {
  it("prefills X with the text and the page, and LinkedIn with the page", () => {
    const links = authorShareLinks("a b", "2 agent skills by A & B");
    const x = new URL(links.x);
    const linkedin = new URL(links.linkedin);

    expect(links.url).toBe("https://agent-skills.md/authors/a%20b");
    expect(`${x.origin}${x.pathname}`).toBe("https://x.com/intent/post");
    expect(x.searchParams.get("text")).toBe("2 agent skills by A & B");
    expect(x.searchParams.get("url")).toBe(links.url);
    expect(`${linkedin.origin}${linkedin.pathname}`).toBe(
      "https://www.linkedin.com/sharing/share-offsite/"
    );
    expect(linkedin.searchParams.get("url")).toBe(links.url);
  });
});

describe("authorCardMarkdown", () => {
  it("links the card image to the author's page", () => {
    expect(authorCardMarkdown("obra", "obra")).toBe(
      "[![obra on Agent-Skills.md](https://agent-skills.md/authors/obra/card.svg)](https://agent-skills.md/authors/obra)"
    );
  });

  it("drops brackets that would end the alt text early", () => {
    expect(authorCardMarkdown("x", "a]b[c")).toContain("[![abc on ");
  });
});

describe("authorCardStats", () => {
  it("leaves out stars and copies at zero", () => {
    expect(
      authorCardStats({ totals, copiedBy: 0 }).map(({ label }) => label)
    ).toEqual(["Skills", "Repositories"]);
    expect(
      authorCardStats({ totals: starred, copiedBy: 1 }).map(
        ({ label, value, unit }) => [label, value, unit]
      )
    ).toEqual([
      ["Skills", 333, ""],
      ["Repositories", 9, ""],
      ["GitHub stars", 481296, ""],
      ["Copied by", 1, "repo"],
    ]);
  });
});

describe("buildAuthorCardSvg", () => {
  const card = (input: Partial<Parameters<typeof buildAuthorCardSvg>[0]>) =>
    buildAuthorCardSvg({
      slug: "anthropics",
      name: "anthropics",
      totals: starred,
      copiedBy: 182,
      rank: { authors: 4405, byStars: 2, bySkills: 32 },
      ...input,
    });
  // Where each text starts and roughly ends, for the texts set from the left.
  const texts = (svg: string) =>
    [...svg.matchAll(/<text x="([\d.]+)" y="(\d+)"[^>]*>([^<]*)<\/text>/g)].map(
      ([, x, y, text]) => ({ x: Number(x), y: Number(y), text })
    );

  it("shows the name, the numbers, the rank and the page address", () => {
    const svg = card({});

    expect(svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg"')).toBe(
      true
    );
    expect(svg).toContain('width="495" height="195"');
    for (const text of [
      ">anthropics<",
      ">333<",
      ">9<",
      ">481,296<",
      ">182<",
      ">repos<",
      ">No. 2 of 4,405 by stars<",
      ">agent-skills.md/authors/anthropics<",
    ]) {
      expect(svg).toContain(text);
    }
    expect(svg).toContain(
      'aria-label="anthropics on Agent-Skills.md. Skills: 333. Repositories: 9. GitHub stars: 481,296. Copied by: 182 repos. Rank #2 of 4,405 by stars"'
    );
  });

  it("loads nothing from another address", () => {
    const svg = card({});

    expect(svg).not.toMatch(/<image|href=|url\(\s*['"]?http|@import|<script/);
    expect(svg.match(/https?:\/\/[^"<\s]+/g)).toEqual([
      "http://www.w3.org/2000/svg",
    ]);
  });

  it("escapes a name taken from someone's frontmatter", () => {
    const svg = card({ name: `<script>"x"&'y'</script>` });

    expect(svg).not.toContain("<script>");
    expect(svg).toContain("&lt;script&gt;&quot;x&quot;&amp;&#39;y&#39;");
  });

  it("leaves out stars, copies and the rank when there are none", () => {
    const svg = card({ totals, copiedBy: 0, rank: null });

    expect(svg).not.toContain("GitHub stars");
    expect(svg).not.toContain("Copied by");
    expect(svg).not.toContain(" of 4,405");
    expect(svg).toContain(">Skills<");
  });

  it("ranks by skills an author without stars", () => {
    expect(
      card({ totals, rank: { authors: 4405, byStars: null, bySkills: 116 } })
    ).toContain(">No. 116 of 4,405 by skills<");
  });

  it("shrinks a long name and cuts one that still does not fit", () => {
    const size = (svg: string) =>
      Number(
        svg.match(/font-size="(\d+)" fill="#17201e" font-family="Georgia/)?.[1]
      );

    expect(size(card({}))).toBe(36);
    expect(size(card({ name: "pluginagentmarketplace-team" }))).toBeLessThan(
      36
    );
    const long = card({ name: "an author name that goes on ".repeat(4) });
    expect(size(long)).toBe(21);
    expect(long).toMatch(/>an author name that[^<]*…</);
  });

  it("keeps four large numbers inside the card, side by side", () => {
    const svg = card({
      totals: {
        skills: 1684,
        indexableSkills: 0,
        repositories: 83,
        stars: 12_345_678,
      },
      copiedBy: 9999,
    });
    const figures = texts(svg).filter(({ y }) => y === 143);

    expect(figures.map(({ text }) => text)).toEqual([
      "1,684",
      "83",
      "12.3M",
      "9,999",
      "repos",
    ]);
    expect(figures.map(({ x }) => x)).toEqual(
      [...figures.map(({ x }) => x)].sort((a, b) => a - b)
    );
    // The unit is the last text, about 28 wide, and stops at the padding.
    expect(figures[figures.length - 1].x + 28).toBeLessThanOrEqual(495 - 26);
  });
});
