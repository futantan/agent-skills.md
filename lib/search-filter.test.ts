import { PgDialect } from "drizzle-orm/pg-core";
import { describe, expect, it } from "vitest";

import { likePattern, searchFilter, tagSpellings } from "./search-filter";

describe("likePattern", () => {
  it("wraps the query so it matches anywhere in the text", () => {
    expect(likePattern("pdf")).toBe("%pdf%");
    expect(likePattern("frontend design")).toBe("%frontend design%");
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

describe("searchFilter", () => {
  const queryOf = (query: string) =>
    new PgDialect().sqlToQuery(searchFilter(query)!);

  it("matches the name, the description or a whole tag", () => {
    const { sql, params } = queryOf("pdf");
    expect(sql).toBe(
      '("skills"."name" ilike $1 or "skills"."description" ilike $2 or "skills"."tags" && $3)'
    );
    expect(params).toEqual(["%pdf%", "%pdf%", '{"pdf","PDF","Pdf"}']);
  });

  it("sends the query as parameters, escaped for LIKE", () => {
    const { params } = queryOf("50%_\\");
    expect(params.slice(0, 2)).toEqual(["%50\\%\\_\\\\%", "%50\\%\\_\\\\%"]);
  });
});
