import { PgDialect } from "drizzle-orm/pg-core";
import { describe, expect, it } from "vitest";

import { ENGLISH_FOR_CHINESE } from "./chinese-terms";
import {
  asksForAnySkill,
  closestMatch,
  githubPath,
  likePattern,
  nameDistance,
  namePatterns,
  searchFilter,
  searchWords,
  singular,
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

  it("drops best, and Codex or agent before skill", () => {
    expect(searchWords("best claude skills for coding")).toEqual(["coding"]);
    expect(searchWords("codex skills for games")).toEqual(["games"]);
    expect(searchWords("agent skills for research")).toEqual(["research"]);
    // Here they are part of what is asked for.
    expect(searchWords("best practices skill")).toEqual(["best", "practices"]);
    expect(searchWords("skill for agent teams")).toEqual(["agent", "teams"]);
    expect(searchWords("codex review")).toEqual(["codex", "review"]);
  });

  it("keeps skill where it is part of the name", () => {
    expect(searchWords("skill creator")).toEqual(["skill", "creator"]);
  });

  it("keeps a query made of dropped words only", () => {
    expect(searchWords("skills")).toEqual(["skills"]);
    expect(searchWords("find skills")).toEqual(["find skills"]);
    expect(searchWords("agent skills")).toEqual(["agent skills"]);
    expect(searchWords("best claude skills")).toEqual(["claude skills"]);
  });
});

describe("a search in Chinese", () => {
  it("is cut into words, spaces or not", () => {
    expect(searchWords("前端设计")).toEqual(["前端", "设计"]);
    expect(searchWords("PPT制作")).toEqual(["PPT", "制作"]);
    expect(searchWords("next.js 部署")).toEqual(["next.js", "部署"]);
  });

  it("keeps words together that the segmenter does not know", () => {
    expect(searchWords("小红书文案")).toEqual(["小红书", "文案"]);
    expect(searchWords("论文润色")).toEqual(["论文", "润色"]);
    expect(searchWords("公众号排版")).toEqual(["公众号", "排版"]);
    expect(searchWords("短视频脚本")).toEqual(["短视频", "脚本"]);
  });

  it("drops what stands around the subject", () => {
    expect(searchWords("做PPT的技能")).toEqual(["PPT"]);
    expect(searchWords("帮我写论文")).toEqual(["论文"]);
    expect(searchWords("claude skill 论文 写作")).toEqual(["论文", "写作"]);
    expect(searchWords("codex 写 小说 skill")).toEqual(["小说"]);
    // Without "skill" the program may be what is asked about.
    expect(searchWords("claude 教程")).toEqual(["claude", "教程"]);
  });

  it("reaches every listed word, whole", () => {
    for (const word of Object.keys(ENGLISH_FOR_CHINESE)) {
      expect(searchWords(word)).toEqual([word]);
    }
  });

  it("also asks for the English words, and knows a name that is just them", () => {
    const { params } = new PgDialect().sqlToQuery(searchFilter("前端设计")!);
    expect(params).toContain("%前端%");
    expect(params).toContain("%frontend%");
    expect(params).toContain("%design%");
    const whole = new RegExp(namePatterns("前端设计").whole, "i");
    expect(whole.test("frontend-design")).toBe(true);
    expect(whole.test("frontend-designer")).toBe(true);
    expect(whole.test("frontend-design-review")).toBe(false);
    const paper = new RegExp(namePatterns("论文").whole, "i");
    expect(paper.test("papers")).toBe(true);
    expect(paper.test("paperclip")).toBe(false);
  });

  it("puts two words side by side before the same words apart", () => {
    const paramsOf = (query: string) =>
      new PgDialect().sqlToQuery(nameDistance(query)).params;
    expect(paramsOf("数据分析")).toContain("%数据分析%");
    expect(paramsOf("claude 数据 分析 skill")).toContain("%数据分析%");
    expect(paramsOf("写作")).not.toContain("%写作%");
    expect(paramsOf("data analysis")).not.toContain("%dataanalysis%");
  });

  it("asks for any skill when it names no subject", () => {
    expect(asksForAnySkill("claude skill 推荐")).toBe(true);
    expect(asksForAnySkill("好用的skills")).toBe(true);
    expect(asksForAnySkill("ppt skill 推荐")).toBe(false);
    expect(asksForAnySkill("best claude skills")).toBe(false);
  });
});

describe("singular", () => {
  it("takes the plural s off", () => {
    expect(singular("engineers")).toBe("engineer");
    expect(singular("Videos")).toBe("Video");
  });

  it("leaves words that end in s without being a plural", () => {
    for (const word of ["aws", "canvas", "css", "nextjs", "redis", "business"])
      expect(singular(word)).toBe(word);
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

describe("searchFilter for a plural", () => {
  it("also asks for the singular, but not when it is all that was typed", () => {
    const paramsOf = (query: string) =>
      new PgDialect().sqlToQuery(searchFilter(query)!).params;
    expect(paramsOf("network engineers")).toContain("%engineer%");
    expect(paramsOf("network engineers")).toContain("%engineers%");
    expect(paramsOf("engineers")).not.toContain("%engineer%");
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
    expect(params.slice(3)).toEqual(["%pdf%", "%form%"]);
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

  it("takes a plural and its singular for one word", () => {
    expect(matches("data engineers", "data-engineer").whole).toBe(true);
    expect(matches("data engineers", "data-engineers").whole).toBe(true);
    expect(matches("data engineers", "data-engineering").words).toBe(false);
  });

  it("reads the signs in a query as themselves", () => {
    expect(matches("c++", "c++").whole).toBe(true);
    expect(matches("next.js", "next-js").whole).toBe(false);
    expect(matches("(", "pdf")).toEqual({ whole: false, words: false });
  });
});
