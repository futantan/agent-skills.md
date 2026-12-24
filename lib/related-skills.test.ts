import { describe, expect, it } from "vitest";

import { relatedSkillIndex } from "./related-skills";

const skill = (id: string, description: string) => {
  const [owner, repo, name] = id.split("/");
  return { id, repoId: `${owner}/${repo}`, name, description };
};

// Enough other skills for "use" and "files" to be common and "pdf" to be rare.
const others = Array.from({ length: 30 }, (_, i) =>
  skill(`other/repo-${i}/task-${i}`, "Use this skill to work with files")
);

const idsFor = (
  given: ReturnType<typeof skill>,
  skills: ReturnType<typeof skill>[],
  limit = 6
) => relatedSkillIndex(skills)(given, limit).map(({ id }) => id);

describe("relatedSkillIndex", () => {
  const pdf = skill("a/docs/pdf", "Use this skill to fill PDF forms");

  it("puts a shared rare word before many shared common ones", () => {
    const merge = skill("b/tools/merge", "Joins several PDFs");
    expect(idsFor(pdf, [pdf, ...others, merge], 1)).toEqual([merge.id]);
  });

  it("takes other repositories only, one skill of each and one of each name", () => {
    const skills = [
      pdf,
      skill("A/Docs/pdf-merge", "Merge PDF forms"),
      skill("b/tools/pdf-forms", "Fill PDF forms"),
      skill("b/tools/pdf-split", "Split PDF forms"),
      skill("c/tools/PDF-Forms", "Fill PDF forms"),
      ...others,
    ];
    const ids = idsFor(pdf, skills);
    expect(ids[0]).toBe("b/tools/pdf-forms");
    expect(ids.filter((id) => /pdf/i.test(id))).toEqual(["b/tools/pdf-forms"]);
  });

  it("answers for a skill the index does not hold", () => {
    const copy = skill("z/copies/pdf", pdf.description);
    expect(idsFor(copy, [pdf, ...others], 1)).toEqual([pdf.id]);
  });

  it("lists nothing when no word is shared", () => {
    expect(idsFor(skill("a/b/c", "中文"), others)).toEqual([]);
  });
});
