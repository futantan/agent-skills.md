import { describe, expect, it } from "vitest";

import {
  breadcrumbJsonLd,
  collectionJsonLd,
  faqJsonLd,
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

describe("collectionJsonLd", () => {
  it("names the list, counts it and numbers its skills from 1", () => {
    expect(
      collectionJsonLd({
        name: "Claude skills for trading",
        description: "Compare trading skills.",
        path: "/collections/trading",
        items: [
          { name: "backtest-expert", path: "/skills/o/r/backtest-expert" },
          { name: "Stock Screener", path: "/skills/o/r/Stock%20Screener" },
        ],
      })
    ).toEqual({
      "@context": "https://schema.org",
      "@type": "ItemList",
      name: "Claude skills for trading",
      description: "Compare trading skills.",
      url: "https://agent-skills.md/collections/trading",
      numberOfItems: 2,
      itemListElement: [
        {
          "@type": "ListItem",
          position: 1,
          name: "backtest-expert",
          item: "https://agent-skills.md/skills/o/r/backtest-expert",
        },
        {
          "@type": "ListItem",
          position: 2,
          name: "Stock Screener",
          item: "https://agent-skills.md/skills/o/r/Stock%20Screener",
        },
      ],
    });
  });
});

describe("faqJsonLd", () => {
  it("pairs each question with its own answer, in order", () => {
    expect(
      faqJsonLd([
        { question: "What is pdf?", answer: "A skill.", link: "ignored" },
        { question: "How do I install pdf?", answer: "Run npx skills add." },
      ] as { question: string; answer: string }[])
    ).toEqual({
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: [
        {
          "@type": "Question",
          name: "What is pdf?",
          acceptedAnswer: { "@type": "Answer", text: "A skill." },
        },
        {
          "@type": "Question",
          name: "How do I install pdf?",
          acceptedAnswer: { "@type": "Answer", text: "Run npx skills add." },
        },
      ],
    });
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
