import { PgDialect } from "drizzle-orm/pg-core";
import { describe, expect, it } from "vitest";

import {
  closestMatch,
  githubPath,
  likePattern,
  namePatterns,
  searchFilter,
  searchWords,
  tagSpellings,
} from "./search-filter";

describe("likePattern", () => {
  it("wraps the query so it matches anywhere in the text", () => {
    expect(likePattern("pdf")).toBe("%pdf%");
  });

  it("finds the words of a name joined by hyphens", () => {
    expect(likePattern("frontend design")).toBe("%frontend_design%");
  });

  it("escapes the wildcards, so they match themselves", () => {
    expect(likePattern("100%")).toBe("%100\\%%");
    expect(likePattern("skill_creator")).toBe("%skill\\_creator%");
  });

  it("escapes the escape character", () => {
    expect(likePattern("C:\\skills")).toBe("%C:\\\\skills%");
    // A trailing backslash would otherwise escape the closing wildcard.
    expect(likePattern("path\\")).toBe("%path\\\\%");
    expect(likePattern("\\%")).toBe("%\\\\\\%%");
  });
});

describe("tagSpellings", () => {
  it("lists the letter cases tags are stored in", () => {
    expect(tagSpellings("api")).toEqual(["api", "API", "Api"]);
    expect(tagSpellings("PyTorch")).toEqual([
      "PyTorch",
      "pytorch",
      "PYTORCH",
      "Pytorch",
    ]);
  });

  it("capitalizes every word of a tag with several", () => {
    expect(tagSpellings("machine learning")).toEqual([
      "machine learning",
      "MACHINE LEARNING",
      "Machine learning",
      "Machine Learning",
    ]);
    expect(tagSpellings("fine-tuning")).toContain("Fine-Tuning");
  });

  it("gives a query without letters once", () => {
    expect(tagSpellings("2024")).toEqual(["2024"]);
  });
});

describe("searchWords", () => {
  it("drops the words that say nothing about the task", () => {
    expect(searchWords("skill for reviewing pull requests")).toEqual([
      "reviewing",
      "pull",
      "requests",
    ]);
    expect(searchWords("trading  skills")).toEqual(["trading"]);
  });

  it("drops Claude where it names the program that runs the skill", () => {
    expect(searchWords("claude trading skill")).toEqual(["trading"]);
    expect(searchWords("canva skill claude")).toEqual(["canva"]);
    expect(searchWords("Claude Code skills for SEO")).toEqual(["SEO"]);
    expect(searchWords("claude api")).toEqual(["claude", "api"]);
    expect(searchWords("claude skills")).toEqual(["claude skills"]);
  });

  it("keeps skill where it is part of the name", () => {
    expect(searchWords("skill creator")).toEqual(["skill", "creator"]);
  });

  it("keeps a query made of dropped words only", () => {
    expect(searchWords("skills")).toEqual(["skills"]);
    expect(searchWords("find skills")).toEqual(["find skills"]);
  });
});

describe("searchFilter", () => {
  const queryOf = (query: string) =>
    new PgDialect().sqlToQuery(searchFilter(query)!);

  it("matches the name, the description, a whole tag or the owner", () => {
    const { sql, params } = queryOf("pdf");
    expect(sql).toContain(
      '("skills"."name" ilike $1 or "skills"."description" ilike $2 or "skills"."tags" && $3)'
    );
    expect(sql).toContain('lower("repos"."owner") = $4');
    expect(params).toEqual(["%pdf%", "%pdf%", '{"pdf","PDF","Pdf"}', "pdf"]);
  });

  it("sends the query as parameters, escaped for LIKE", () => {
    const { params } = queryOf("50%_\\");
    expect(params.slice(0, 2)).toEqual(["%50\\%\\_\\\\%", "%50\\%\\_\\\\%"]);
  });

  it("asks for every word of a query, or for the query as a tag", () => {
    const { sql, params } = queryOf("machine learning");
    expect(sql).toMatch(
      /^\(\(\(.*\) and \(.*\)\) or "skills"\."tags" && \$7\)$/
    );
    expect(params[0]).toBe("%machine%");
    expect(params[3]).toBe("%learning%");
    expect(params[6]).toContain("Machine Learning");
  });
});

describe("githubPath", () => {
  const pdf = { owner: "anthropics", repo: "skills", skill: "pdf" };

  it("reads an owner, a repository and a skill's id", () => {
    expect(githubPath("Anthropics")).toEqual({ owner: "anthropics" });
    expect(githubPath("Anthropics/Skills")).toEqual({
      owner: "anthropics",
      repo: "skills",
    });
    expect(githubPath("anthropics/skills/pdf")).toEqual(pdf);
  });

  it("reads the addresses people copy from GitHub", () => {
    for (const address of [
      "https://github.com/anthropics/skills/tree/main/skills/pdf",
      "https://github.com/anthropics/skills/tree/main/skills/pdf/",
      "github.com/anthropics/skills/blob/main/skills/pdf/SKILL.md?plain=1#L3",
    ]) {
      expect(githubPath(address)).toEqual(pdf);
    }
    for (const address of [
      "https://github.com/vercel/next.js",
      "https://github.com/vercel/next.js.git",
      "http://www.github.com/vercel/next.js/#readme",
    ]) {
      expect(githubPath(address)).toEqual({ owner: "vercel", repo: "next.js" });
    }
  });

  it("leaves other searches alone", () => {
    for (const query of ["ui/ux design", "c++", "c#", "写作", "next.js", ""]) {
      expect(githubPath(query)).toBeUndefined();
    }
  });
});

describe("closestMatch", () => {
  it("lists nothing first for a single word", () => {
    expect(closestMatch("pdf")).toBeUndefined();
  });

  it("takes the query as typed, or a name with all of its words", () => {
    const { params } = new PgDialect().sqlToQuery(
      closestMatch("pdf for forms")!
    );
    expect(params[0]).toBe("%pdf_for_forms%");
    expect(params.slice(3)).toEqual(["%pdf%", "%forms%"]);
  });
});

describe("namePatterns", () => {
  // The patterns use only syntax that Postgres and JavaScript read alike.
  const matches = (query: string, name: string) => {
    const { whole, words } = namePatterns(query);
    return {
      whole: new RegExp(whole, "i").test(name),
      words: words.every((word) => new RegExp(word, "i").test(name)),
    };
  };

  it("tells a name that is the query from one that holds more", () => {
    expect(matches("seo audit", "SEO Audit").whole).toBe(true);
    expect(matches("find skills", "find-skills").whole).toBe(true);
    expect(matches("seo audit", "seo-audit-pro")).toEqual({
      whole: false,
      words: true,
    });
  });

  it("takes the words of a name whole", () => {
    expect(matches("canva skill", "canva-agent-guide").words).toBe(true);
    expect(matches("canva skill", "canvas-design").words).toBe(false);
  });

  it("reads the signs in a query as themselves", () => {
    expect(matches("c++", "c++").whole).toBe(true);
    expect(matches("next.js", "next-js").whole).toBe(false);
    expect(matches("(", "pdf")).toEqual({ whole: false, words: false });
  });
});
