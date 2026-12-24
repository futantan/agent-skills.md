import { readFileSync } from "node:fs";
import { expect, it, vi } from "vitest";
import { generateMetadata } from "./page";

vi.mock("@/db", () => ({ db: {} }));

// Fixed until 2027-01-07. The home page's new title of 2026-12-24 is on trial
// until then: another edit would leave no way to tell what moved the clicks,
// and other sites lost rankings by rewriting their main page. After that date, change the
// texts here together with the page and add a line to docs/seo-changelog.md.
it("keeps the home page's title and description", async () => {
  expect(await generateMetadata({})).toMatchObject({
    title: {
      absolute: "Agent Skills and Claude Skills Directory | Agent-Skills.md",
    },
    description:
      "Search agent skills and Claude skills for Claude Code, Codex, Cursor and other AI agents. Read each SKILL.md in full and install it with one command.",
  });
});

// Rendering the page needs the database, so the heading is read from the source.
it("keeps the home page's h1", () => {
  const source = readFileSync(new URL("./page.tsx", import.meta.url), "utf8");
  const headings = [...source.matchAll(/<h1[^>]*>([\s\S]*?)<\/h1>/g)].map(
    ([, content]) =>
      content
        .replace(/<[^>]*>|\{" "\}/g, " ")
        .replace(/\s+/g, " ")
        .trim()
  );
  expect(headings).toEqual(["Find awesome Agent Skills"]);
});
