import { afterEach, describe, expect, it, vi } from "vitest";

import { fetchSkillFolder } from "./github-files";

const blob = (path: string) => ({ path, type: "blob", sha: path });

// Answers by the part of the address that names the tree.
function gitHubHas(
  trees: Record<string, { truncated?: boolean; paths: string[] }>
) {
  vi.stubGlobal("fetch", async (input: string | URL) => {
    const name = /\/git\/trees\/([^?]+)/.exec(String(input))?.[1] ?? "";
    const tree = trees[decodeURIComponent(name)];
    return tree
      ? Response.json({
          truncated: tree.truncated ?? false,
          tree: tree.paths.map(blob),
        })
      : Response.json({ message: "Not Found" }, { status: 404 });
  });
}

// Trees are remembered for each repository, so every test takes its own.
const folderOf = async (repo: string, bodyPath: string | null) => {
  const { entries, prefix } = await fetchSkillFolder({
    owner: "o",
    repo,
    basePath: "skills",
    skillDir: "pdf",
    bodyPath,
  });
  return { prefix, paths: entries.map(({ path }) => path) };
};

describe("fetchSkillFolder", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("reads the skill's folder alone when the tree is cut short", async () => {
    gitHubHas({
      HEAD: { truncated: true, paths: ["a.txt"] },
      "HEAD:plugins/my docs/pdf": { paths: ["SKILL.md", "scripts/fill.py"] },
    });
    expect(await folderOf("large", "plugins/my docs/pdf/SKILL.md")).toEqual({
      prefix: "plugins/my docs/pdf",
      paths: [
        "plugins/my docs/pdf/SKILL.md",
        "plugins/my docs/pdf/scripts/fill.py",
      ],
    });
  });

  it("fails on a tree cut short when the folder is not known", async () => {
    gitHubHas({ HEAD: { truncated: true, paths: ["skills/pdf/SKILL.md"] } });
    await expect(folderOf("unknown", null)).rejects.toThrow("too large");
  });

  it("takes the folder the shown SKILL.md came from, not a namesake", async () => {
    gitHubHas({
      HEAD: { paths: ["skills/pdf/SKILL.md", "plugins/fill-pdf/SKILL.md"] },
    });
    const { prefix } = await folderOf("two", "plugins/fill-pdf/SKILL.md");
    expect(prefix).toBe("plugins/fill-pdf");
  });

  it("looks for the skill again once its file has moved", async () => {
    gitHubHas({ HEAD: { paths: ["skills/pdf/SKILL.md"] } });
    const { prefix } = await folderOf("moved", "old/pdf/SKILL.md");
    expect(prefix).toBe("skills/pdf");
  });
});
