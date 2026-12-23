import { describe, expect, it } from "vitest";

import {
  badgePath,
  buildBadgeSvg,
  estimateTextWidth,
  pickBadgeRepo,
  skillCountLabel,
} from "./badge";

const widthOf = (svg: string) =>
  Number(svg.match(/^<svg [^>]*?width="(\d+)"/)?.[1]);

describe("skillCountLabel", () => {
  it("says skill for one and groups thousands", () => {
    expect(skillCountLabel(1)).toBe("1 skill");
    expect(skillCountLabel(12)).toBe("12 skills");
    expect(skillCountLabel(1687)).toBe("1,687 skills");
  });
});

describe("badgePath", () => {
  it("keeps the slash between owner and repository and encodes the rest", () => {
    expect(badgePath("vercel/next.js")).toBe("/badge/vercel/next.js");
    expect(badgePath("a b/c?d")).toBe("/badge/a%20b/c%3Fd");
  });
});

describe("buildBadgeSvg", () => {
  const badge = (count: number) =>
    buildBadgeSvg({
      label: "agent-skills.md",
      message: skillCountLabel(count),
    });

  it("grows with the count", () => {
    const widths = [1, 12, 123, 1234].map((count) => widthOf(badge(count)));

    expect(widths).toEqual([...widths].sort((a, b) => a - b));
    expect(new Set(widths).size).toBe(widths.length);
  });

  it("leaves room for each text beside its padding", () => {
    const svg = badge(1234);
    const lengths = [...svg.matchAll(/y="140"[^>]*textLength="(\d+)"/g)].map(
      (match) => Number(match[1]) / 10
    );

    expect(lengths).toEqual([
      Math.ceil(estimateTextWidth("agent-skills.md")),
      Math.ceil(estimateTextWidth("1,234 skills")),
    ]);
    expect(widthOf(svg)).toBe(lengths[0] + lengths[1] + 24);
  });

  it("names itself for screen readers and on hover", () => {
    const svg = buildBadgeSvg({
      label: "agent-skills.md",
      message: "12 skills",
      title: "obra/superpowers: 12 skills on agent-skills.md",
    });

    expect(svg).toContain(
      'aria-label="obra/superpowers: 12 skills on agent-skills.md"'
    );
    expect(svg).toContain(
      "<title>obra/superpowers: 12 skills on agent-skills.md</title>"
    );
  });

  it("escapes the label, the message and the title", () => {
    const svg = buildBadgeSvg({
      label: `a&b<c>"d"`,
      message: `'e'</text><script>`,
      title: `x"y & <z>`,
    });

    expect(svg).toContain(">a&amp;b&lt;c&gt;&quot;d&quot;</text>");
    expect(svg).toContain(">&#39;e&#39;&lt;/text&gt;&lt;script&gt;</text>");
    expect(svg).toContain('aria-label="x&quot;y &amp; &lt;z&gt;"');
    expect(svg).toContain("<title>x&quot;y &amp; &lt;z&gt;</title>");
    expect(svg).not.toContain("<script>");
  });
});

describe("pickBadgeRepo", () => {
  const url = "https://github.com/New/Name";
  const row = (id: string, skillCount: number) => ({ id, url, skillCount });

  it("keeps the id as written when it holds skills", () => {
    expect(
      pickBadgeRepo("old/name", [row("old/name", 2), row("New/Name", 9)])?.id
    ).toBe("old/name");
  });

  it("falls back to the id holding the most skills", () => {
    const rows = [row("old/name", 0), row("new/name", 3), row("New/Name", 9)];

    expect(pickBadgeRepo("old/name", rows)?.id).toBe("New/Name");
    expect(pickBadgeRepo("NEW/NAME", rows)?.id).toBe("New/Name");
  });

  it("prefers GitHub's spelling between ids holding as many skills", () => {
    expect(
      pickBadgeRepo("NEW/name", [row("new/name", 5), row("New/Name", 5)])?.id
    ).toBe("New/Name");
  });

  it("finds nothing when no id holds a skill", () => {
    expect(pickBadgeRepo("new/name", [row("new/name", 0)])).toBeNull();
    expect(pickBadgeRepo("new/name", [])).toBeNull();
  });
});
