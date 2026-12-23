import { describe, expect, it } from "vitest";

import {
  breadcrumbJsonLd,
  itemListJsonLd,
  serializeJsonLd,
  skillJsonLd,
} from "./structured-data";

describe("serializeJsonLd", () => {
  it("keeps text from a repo from closing the script tag", () => {
    const serialized = serializeJsonLd({
      name: "</script><script>alert(1)</script>",
    });
    expect(serialized).not.toContain("<");
    expect(JSON.parse(serialized)).toEqual({
      name: "</script><script>alert(1)</script>",
    });
  });
});

describe("breadcrumbJsonLd", () => {
  it("numbers the trail from 1 with absolute, encoded URLs", () => {
    const { itemListElement } = breadcrumbJsonLd([
      { name: "Skills", path: "/skills" },
      { name: "Agent Browser", path: "/skills/o/r/Agent%20Browser" },
    ]);
    expect(itemListElement).toEqual([
      {
        "@type": "ListItem",
        position: 1,
        name: "Skills",
        item: "https://agent-skills.md/skills",
      },
      {
        "@type": "ListItem",
        position: 2,
        name: "Agent Browser",
        item: "https://agent-skills.md/skills/o/r/Agent%20Browser",
      },
    ]);
  });
});

describe("itemListJsonLd", () => {
  it("continues the numbering on a later page", () => {
    const { itemListElement } = itemListJsonLd(
      [
        { name: "a", path: "/skills/o/r/a" },
        { name: "b", path: "/skills/o/r/b" },
      ],
      101
    );
    expect(itemListElement.map(({ position }) => position)).toEqual([101, 102]);
  });
});

describe("skillJsonLd", () => {
  const skill = {
    id: "o/r/pdf",
    name: "pdf",
    description: "Reads PDFs.",
    tags: ["documents", "ocr"],
    githubUrl: "https://github.com/o/r/tree/HEAD/skills/pdf",
    license: "Apache-2.0",
  };

  it("describes the skill as source code in its GitHub folder", () => {
    expect(skillJsonLd(skill)).toMatchObject({
      "@type": "SoftwareSourceCode",
      name: "pdf",
      url: "https://agent-skills.md/skills/o/r/pdf",
      codeRepository: "https://github.com/o/r/tree/HEAD/skills/pdf",
      keywords: "documents, ocr",
      license: "https://spdx.org/licenses/Apache-2.0.html",
    });
  });

  it("leaves out a license GitHub could not name and empty keywords", () => {
    const serialized = JSON.parse(
      serializeJsonLd(
        skillJsonLd({ ...skill, tags: [], license: "NOASSERTION" })
      )
    );
    expect(serialized).not.toHaveProperty("license");
    expect(serialized).not.toHaveProperty("keywords");
  });
});
