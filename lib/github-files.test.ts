import { describe, expect, it } from "vitest";

import { buildFileTree } from "./github-files";

const entries = [
  { path: "SKILL.md", type: "blob" as const, sha: "0" },
  { path: "docs", type: "tree" as const, sha: "1" },
  { path: "docs/guide.md", type: "blob" as const, sha: "2" },
];

describe("buildFileTree", () => {
  it("builds a repository-root tree when the prefix is empty", () => {
    const root = buildFileTree(entries, "", "using-lwc");

    expect(root).toMatchObject({
      name: "using-lwc",
      path: "",
      type: "dir",
    });
    expect(root.children?.map(({ path, type }) => ({ path, type }))).toEqual([
      { path: "docs", type: "dir" },
      { path: "SKILL.md", type: "file" },
    ]);
  });

  it("keeps the folder prefix in node paths for nested skills", () => {
    const root = buildFileTree(
      [
        { path: "skills/pdf/SKILL.md", type: "blob", sha: "0" },
        { path: "skills/pdf/scripts", type: "tree", sha: "1" },
      ],
      "skills/pdf"
    );

    expect(root.name).toBe("pdf");
    expect(root.children?.[0]).toMatchObject({
      name: "scripts",
      path: "skills/pdf/scripts",
      type: "dir",
    });
  });
});
