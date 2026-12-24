import { db } from "@/db";
import { reposTable, skillsTable } from "@/db/schema";
import { findSkillNameSlug } from "@/lib/skill-name-queries";
import { skillNamePath, versionText } from "@/lib/skill-names";
import { currentRepoId, skillPath } from "@/lib/skill-seo";
import { eq, inArray, sql } from "drizzle-orm";
import { unstable_cache } from "next/cache";

export const BEST_SKILLS_PATH = "/best-claude-skills";

// The day a person last read every SKILL.md below and checked its origin.
export const BEST_SKILLS_REVIEWED = "2026-12-24";

export const BEST_SKILLS_SHOWN = 20;

export type ListedSkill = {
  // The name the install command takes.
  name: string;
  // Names the publisher used before. Copies still carry them.
  formerNames?: string[];
  // The publisher's repository, by the name GitHub uses today.
  repo: string;
  // The publisher's skill in our database.
  id: string;
  // How the publisher's descriptions have begun, one for each wording it ever
  // published. A copy keeps the wording of the day it was made, so matching
  // only the current one would miss most copies.
  openings: string[];
  // Completes "the skill for ...".
  job: string;
};

export type RankedSkill = ListedSkill & {
  what: string;
  needs: string;
};

// The skills the ranking chooses from: the ones with the most owners on the
// review day, and a few just below the cut that could move up. Origins were
// decided by hand from the Git history of the publishers' repositories. The
// stored primary of a copy (canonicalSkillId) is not used, neither for the
// origin nor for the count: for several of these it is a project that copied
// the skill, and it can outlive a copy its owner has since rewritten.
export const RANKED_SKILLS: RankedSkill[] = [
  // Everything from anthropics/skills was in its first commit of 2025-10-15
  // (37292f3) unless a comment says otherwise.
  {
    name: "skill-creator",
    repo: "anthropics/skills",
    id: "anthropics/skills/skill-creator",
    openings: [
      "Guide for creating effective skills. This skill",
      "Create new skills, modify and improve existing skills",
    ],
    job: "writing new skills",
    what: "Takes you from an idea to a working skill: it asks what the skill should do, drafts the SKILL.md, runs test prompts and shows you the results. It can also rewrite a description so that Claude loads the skill at the right time.",
    needs:
      "Python for its test scripts, and the claude command for the one that tunes descriptions.",
  },
  {
    // Added on 2025-11-12 (e5c6015).
    name: "frontend-design",
    repo: "anthropics/skills",
    id: "anthropics/skills/frontend-design",
    openings: [
      "Create distinctive, production-grade frontend interfaces",
      "Guidance for distinctive, intentional visual design",
    ],
    job: "interface design",
    what: "Makes Claude work like a design lead: settle the subject, colors, type and layout, check that plan against the brief, then build. It names the habits that make generated pages look alike, so Claude can avoid them.",
    needs: "Nothing to install. The skill is one SKILL.md file.",
  },
  {
    name: "pdf",
    repo: "anthropics/skills",
    id: "anthropics/skills/pdf",
    openings: [
      "Comprehensive PDF manipulation toolkit",
      "Use this skill whenever the user wants to do anything with PDF files",
    ],
    job: "PDF files",
    what: "Reads, merges, splits, rotates and creates PDF files, and pulls out text and tables. Bundled scripts fill in PDF forms.",
    needs:
      "Python with pypdf, pdfplumber and reportlab. Scanned pages also need pytesseract.",
  },
  {
    name: "pptx",
    repo: "anthropics/skills",
    id: "anthropics/skills/pptx",
    openings: [
      "Presentation creation, editing, and analysis",
      "Use this skill any time a .pptx",
    ],
    job: "PowerPoint decks",
    what: "Creates PowerPoint decks from a script and edits existing decks and templates through the XML inside the file. It turns the slides into images so that Claude can look at them before you do.",
    needs:
      "Node.js with pptxgenjs, Python, and LibreOffice with Poppler for the visual check.",
  },
  {
    name: "mcp-builder",
    repo: "anthropics/skills",
    id: "anthropics/skills/mcp-builder",
    openings: ["Guide for creating high-quality MCP"],
    job: "building MCP servers",
    what: "Builds an MCP server in four phases: research and planning, implementation, review and testing, then a set of questions that check whether a model can use it. It recommends TypeScript and covers Python too.",
    needs:
      "Network access to read the MCP and SDK documentation, plus Node.js or Python.",
  },
  {
    name: "docx",
    repo: "anthropics/skills",
    id: "anthropics/skills/docx",
    openings: [
      "Comprehensive document creation, editing, and analysis",
      "Use this skill whenever the user wants to create, read, edit, or manipulate Word documents",
    ],
    job: "Word documents",
    what: "Creates Word documents from a script and edits existing ones through their XML, including tracked changes and comments. It renders the result to images for a last look.",
    needs:
      "Node.js with the docx package, Python, Pandoc for reading, and LibreOffice with Poppler for the check.",
  },
  {
    name: "xlsx",
    repo: "anthropics/skills",
    id: "anthropics/skills/xlsx",
    openings: [
      "Comprehensive spreadsheet creation, editing, and analysis",
      "Use this skill any time a spreadsheet file",
    ],
    job: "spreadsheets",
    what: "Builds and edits spreadsheets with live formulas, recalculates the workbook and lists the formula errors it finds. It tells Claude to follow the conventions of a file that already exists.",
    needs:
      "Python with openpyxl and pandas, and LibreOffice for recalculating.",
  },
  {
    name: "webapp-testing",
    repo: "anthropics/skills",
    id: "anthropics/skills/webapp-testing",
    openings: ["Toolkit for interacting with and testing local web app"],
    job: "testing web apps",
    what: "Tests a web app that runs on your machine. A helper script starts the servers, then Claude drives headless Chromium: it clicks, takes screenshots and reads the browser console.",
    needs: "Python with Playwright and its Chromium browser.",
  },
  {
    name: "canvas-design",
    repo: "anthropics/skills",
    id: "anthropics/skills/canvas-design",
    openings: ["Create beautiful visual art in .png and .pdf"],
    job: "posters and still images",
    what: "Makes posters and other still images. Claude first writes a short design philosophy, then expresses it as a PNG or PDF with very little text.",
    needs:
      "The SKILL.md names no drawing tool, so Claude picks one. The fonts come with the skill.",
  },
  {
    // 0f77e50 of 2025-11-17: "Update example skills and rename
    // 'artifacts-builder'".
    name: "web-artifacts-builder",
    formerNames: ["artifacts-builder"],
    repo: "anthropics/skills",
    id: "anthropics/skills/web-artifacts-builder",
    openings: ["Suite of tools for creating elaborate, multi-component"],
    job: "multi-part web artifacts",
    what: "Sets up a React project with Tailwind CSS and shadcn/ui, then packs it into one HTML file you can share as a Claude artifact. It was called artifacts-builder until November 2025, and we count copies under both names.",
    needs:
      "Node.js 18 or later, Bash, and network access to install the packages.",
  },
  {
    name: "theme-factory",
    repo: "anthropics/skills",
    id: "anthropics/skills/theme-factory",
    openings: ["Toolkit for styling artifacts with a theme"],
    job: "color and font themes",
    what: "Applies one of ten ready-made themes, each a color palette with a font pairing, to slides, documents or web pages. It shows you the themes and waits for your choice, or makes a new one to fit.",
    needs: "Nothing to install. The themes come with the skill.",
  },
  {
    name: "internal-comms",
    repo: "anthropics/skills",
    id: "anthropics/skills/internal-comms",
    openings: ["A set of resources to help me write all kinds of internal"],
    job: "company updates",
    what: "Gives Claude a format for each kind of company writing: weekly progress updates, newsletters, FAQ answers and general announcements.",
    needs: "Nothing to install. The formats come with the skill.",
  },
  {
    name: "brand-guidelines",
    repo: "anthropics/skills",
    id: "anthropics/skills/brand-guidelines",
    openings: ["Applies Anthropic's official brand colors"],
    job: "Anthropic's brand style",
    what: "Applies the brand of Anthropic itself: its hex colors, Poppins for headings and Lora for text. To use it for your own company, replace those values.",
    needs:
      "python-pptx to style slides. Without the two fonts it falls back to Arial and Georgia.",
  },
  {
    name: "slack-gif-creator",
    repo: "anthropics/skills",
    id: "anthropics/skills/slack-gif-creator",
    openings: [
      "Toolkit for creating animated GIFs optimized for Slack",
      "Knowledge and utilities for creating animated GIFs optimized for Slack",
    ],
    job: "Slack GIFs",
    what: "Draws animated GIFs frame by frame and sizes them for Slack: 128 by 128 pixels for an emoji, 480 by 480 for a message, with few colors to keep the file small.",
    needs: "Python with Pillow, imageio and NumPy.",
  },
  {
    // Published on 2026-01-14 as react-best-practices (5a9ef01) and renamed
    // the same day (73912c3). Its frontmatter says "author: vercel".
    name: "vercel-react-best-practices",
    formerNames: ["react-best-practices"],
    repo: "vercel-labs/agent-skills",
    id: "vercel-labs/agent-skills/vercel-react-best-practices",
    openings: [
      "React and Next.js performance optimization guidelines from Vercel Engineering",
    ],
    job: "faster React code",
    what: "A set of performance rules for React and Next.js in eight groups, ordered by impact: chained data requests and bundle size first, small JavaScript savings last. Claude applies them when it writes or reviews components.",
    needs: "Nothing to install. The rules come with the skill.",
  },
  {
    name: "algorithmic-art",
    repo: "anthropics/skills",
    id: "anthropics/skills/algorithmic-art",
    openings: ["Creating algorithmic art using p5.js"],
    job: "generative art",
    what: "Creates generative art with p5.js, such as flow fields and particle systems. The result is one HTML page with controls, and the same seed always draws the same picture.",
    needs: "A browser, and network access to load p5.js.",
  },
  {
    // Published on 2026-01-12 (f2878c7) in the repository of the tool itself.
    name: "agent-browser",
    repo: "vercel-labs/agent-browser",
    id: "vercel-labs/agent-browser/agent-browser",
    openings: [
      "Automates browser interactions for web testing",
      "Browser automation CLI for AI agents. Use when the user",
    ],
    job: "browser automation",
    what: "Lets Claude drive Chrome from the command line: open pages, fill in forms, click, take screenshots and extract data. The SKILL.md is short on purpose and has Claude load the full guide from the installed tool.",
    needs: "The agent-browser package from npm, and Chrome or Chromium.",
  },
  {
    // In obra/superpowers since 2025-10-16 (9c9547c).
    name: "brainstorming",
    repo: "obra/superpowers",
    id: "obra/superpowers/brainstorming",
    openings: [
      "IMMEDIATELY USE THIS SKILL when creating or develop",
      "Use when creating or developing",
      "You MUST use this before any creative work",
    ],
    job: "planning before building",
    what: "Makes Claude find out what you want, and why, before it builds. It lays out the approaches, lets you pick one and writes a design document for you to approve.",
    needs:
      "Nothing to install. Showing mockups in a browser tab is optional and uses Node.js.",
  },
  {
    // Published on 2026-01-14 (9e2435e). Its frontmatter says "author: vercel".
    name: "web-design-guidelines",
    repo: "vercel-labs/agent-skills",
    id: "vercel-labs/agent-skills/web-design-guidelines",
    openings: ["Review UI code for Web Interface Guidelines compliance"],
    job: "interface reviews",
    what: "Checks your interface code against Vercel's Web Interface Guidelines and reports each finding with its file and line.",
    needs:
      "Nothing to install. Copies made before October 29, 2026 fetch the rules from GitHub at each review, and the current version ships them.",
  },
  {
    // In obra/superpowers since 2025-10-16 (9c9547c).
    name: "test-driven-development",
    repo: "obra/superpowers",
    id: "obra/superpowers/test-driven-development",
    openings: [
      "Use when implementing any feature or bugfix, before writing implementation code",
    ],
    job: "writing tests first",
    what: "Holds Claude to one order of work: write a failing test, watch it fail, write the least code that passes, then clean up. Code written before its test has to be deleted.",
    needs: "A test runner in your project.",
  },
  {
    // Added on 2025-12-04 (0075614).
    name: "doc-coauthoring",
    repo: "anthropics/skills",
    id: "anthropics/skills/doc-coauthoring",
    openings: ["Guide users through a structured workflow for co-authoring"],
    job: "writing documents together",
    what: "Writes a document with you in three stages: collect the context, build it section by section, then have a Claude without that context read it and report what is unclear.",
    needs:
      "Nothing to install. The reader test runs by itself where the agent has subagents.",
  },
  {
    // In obra/superpowers since 2025-10-16 (9c9547c).
    name: "systematic-debugging",
    repo: "obra/superpowers",
    id: "obra/superpowers/systematic-debugging",
    openings: [
      "Use when encountering any bug, test failure, or unexpected behavior, before proposing fixes",
    ],
    job: "finding the cause of a bug",
    what: "Forbids a fix until the cause is known. Claude reads the error, reproduces it, compares it with code that works and tests one explanation at a time.",
    needs: "Nothing to install.",
  },
];

// Named under a task and too rarely copied to come near the ranking.
export const TASK_SKILLS: ListedSkill[] = [
  {
    // First commit of its own repository, 2025-11-30 (ce4372c).
    name: "ui-ux-pro-max",
    repo: "nextlevelbuilder/ui-ux-pro-max-skill",
    id: "nextlevelbuilder/ui-ux-pro-max-skill/ui-ux-pro-max",
    openings: [
      "UI/UX design intelligence. 50 styles",
      "UI/UX design intelligence for web",
      "Frontend UI/UX design best practice for web and mobile",
    ],
    job: "choosing a visual style",
  },
  {
    // 2025-12-16 (01d93fc), as are the next two.
    name: "godot-gdscript-patterns",
    repo: "wshobson/agents",
    id: "wshobson/agents/godot-gdscript-patterns",
    openings: ["Master Godot 4 GDScript patterns"],
    job: "Godot games",
  },
  {
    name: "unity-ecs-patterns",
    repo: "wshobson/agents",
    id: "wshobson/agents/unity-ecs-patterns",
    openings: ["Master Unity ECS (Entity Component System)"],
    job: "Unity games",
  },
  {
    name: "react-native-architecture",
    repo: "wshobson/agents",
    id: "wshobson/agents/react-native-architecture",
    openings: ["Build production React Native apps with Expo"],
    job: "mobile apps",
  },
  {
    // The stored primary is sickn33/agentic-awesome-skills, whose commit
    // 4e8e506 reads "add 33 skills from vudovn/antigravity-kit", the former
    // name of this repository.
    name: "game-design",
    repo: "vudovn/ag-kit",
    id: "vudovn/antigravity-kit/game-design",
    openings: ["Game design principles. GDD structure"],
    job: "game design",
  },
  {
    // First commit of its own repository, 2025-10-19 (09ed308).
    name: "notebooklm",
    repo: "PleasePrompto/notebooklm-skill",
    id: "PleasePrompto/notebooklm-skill/notebooklm",
    openings: ["Use this skill to query your Google NotebookLM notebooks"],
    job: "answers from your own sources",
  },
  {
    // In K-Dense-AI/claude-scientific-writer since 2025-10-26 (d97a126);
    // this repository of the same owner has the maintained version.
    name: "literature-review",
    repo: "K-Dense-AI/scientific-agent-skills",
    id: "K-Dense-AI/scientific-agent-skills/literature-review",
    openings: [
      "Conduct comprehensive, systematic literature reviews",
      "Conducts systematic, scoping, and narrative literature reviews",
    ],
    job: "literature reviews",
  },
  {
    name: "citation-management",
    repo: "K-Dense-AI/scientific-agent-skills",
    id: "K-Dense-AI/scientific-agent-skills/citation-management",
    openings: ["Comprehensive citation management for academic research"],
    job: "references",
  },
  {
    // First commit, 2025-10-17 (044d48b). The stored primary,
    // MoizIbnYousaf/ai-agent-skills, is a collection.
    name: "content-research-writer",
    repo: "ComposioHQ/awesome-claude-skills",
    id: "composiohq/awesome-claude-skills/content-research-writer",
    openings: [
      "Assists in writing high-quality content by conducting research",
    ],
    job: "essays with sources",
  },
  {
    // kepano/obsidian-skills until it moved to the Obsidian organization.
    name: "obsidian-markdown",
    repo: "obsidianmd/obsidian-skills",
    id: "kepano/obsidian-skills/obsidian-markdown",
    openings: ["Create and edit Obsidian Flavored Markdown"],
    job: "Obsidian notes",
  },
];

export type Task = {
  id: string;
  title: string;
  intro: string;
  // A slug of lib/collections.ts, where one covers the task.
  collection?: string;
  picks: { name: string; line: string }[];
};

export const TASKS: Task[] = [
  {
    id: "coding",
    title: "Best Claude skills for coding",
    intro:
      "The first two test and speed up what Claude builds. The other two set the order in which it works.",
    picks: [
      {
        name: "webapp-testing",
        line: "Opens your running app in a browser to check that it works.",
      },
      {
        name: "vercel-react-best-practices",
        line: "For React and Next.js projects that load or respond slowly.",
      },
      {
        name: "test-driven-development",
        line: "No feature or bug fix without a test that failed first.",
      },
      {
        name: "systematic-debugging",
        line: "Keeps Claude from trying one guess after another on a bug.",
      },
    ],
  },
  {
    id: "design",
    title: "Best Claude skills for design and websites",
    intro:
      "Start with frontend-design for a new page and use web-design-guidelines to review it afterwards.",
    collection: "design",
    picks: [
      {
        name: "frontend-design",
        line: "Gives a website a look of its own, chosen for its subject.",
      },
      {
        name: "canvas-design",
        line: "For a poster, a cover or another still image.",
      },
      {
        name: "web-design-guidelines",
        line: "Reviews finished interface code, accessibility included.",
      },
      {
        name: "ui-ux-pro-max",
        line: "A database of styles, palettes and font pairings that Claude searches with a Python script.",
      },
    ],
  },
  {
    id: "documents",
    title: "Best Claude skills for documents",
    intro:
      "The first four come from Anthropic, one for each file type. The fifth helps with the text itself.",
    collection: "documents",
    picks: [
      {
        name: "pdf",
        line: "Text and table extraction, forms, merging and splitting.",
      },
      { name: "pptx", line: "New decks, or edits to your own template." },
      { name: "docx", line: "Word files, with tracked changes and comments." },
      { name: "xlsx", line: "Spreadsheets whose formulas still calculate." },
      {
        name: "doc-coauthoring",
        line: "Proposals, specs and decision documents, written in stages.",
      },
    ],
  },
  {
    id: "game-development",
    title: "Best Claude skills for game development",
    intro:
      "Few people copy game skills, so these numbers are small and say little about rank. Choose by engine.",
    collection: "game-development",
    picks: [
      {
        name: "godot-gdscript-patterns",
        line: "Signals, scenes and state machines in Godot 4, with GDScript examples.",
      },
      {
        name: "unity-ecs-patterns",
        line: "Unity's entity component system, for games with thousands of moving objects.",
      },
      {
        name: "game-design",
        line: "Core loop, difficulty, rewards and the design document, for any engine.",
      },
    ],
  },
  {
    id: "students-and-research",
    title: "Best Claude skills for students and research",
    intro:
      "Check every reference yourself. These skills make Claude look sources up, and it can still get one wrong.",
    collection: "academic-research",
    picks: [
      {
        name: "content-research-writer",
        line: "Works through an essay or article with you: outline, sources, then feedback on each section.",
      },
      {
        name: "obsidian-markdown",
        line: "Writes study notes with the links, callouts and properties Obsidian understands.",
      },
      {
        name: "notebooklm",
        line: "Asks your Google NotebookLM notebooks and answers from the sources you uploaded. Needs Chrome and a Google login.",
      },
      {
        name: "literature-review",
        line: "Searches PubMed, arXiv and other databases, screens the papers and writes the review.",
      },
      {
        name: "citation-management",
        line: "Turns a DOI or PubMed ID into a BibTeX entry and checks references you already have.",
      },
    ],
  },
];

// Repositories GitHub marked as forks on the review day, among those holding a
// skill listed here. A fork has the skill because its parent has it.
const FORKS = new Set([
  "akikungz/vercel-agent-skills",
  "aliang-cn/skills",
  "blackbytessa/agent-skills",
  "crystal9114/notebooklm-skill",
  "duck4nh/antigravity-kit",
  "egradman/engineering",
  "hairyf/skills",
  "imaimai17468/modern-short-video-skills",
  "isyn/stdb-skills",
  "jarmen423/skills",
  "op0ai/claude-skills",
  "sebas-aikon-intelligence/antigravity-awesome-skills",
  "shafran123/skills",
  "skillcreatorai/awesome-agent-skills",
  "universokobana/kobana-agent-skills",
  "zeinalii/skills",
  "zhangcurosr/anthropics_skills",
]);

// Accounts that belong to one owner, so that they count once and a publisher
// is not counted as a copier of its own skill.
const SAME_OWNER = new Map([
  // Two earlier names of openclaw.
  ["clawdbot", "openclaw"],
  ["moltbot", "openclaw"],
  ["vercel", "vercel-labs"],
  ["kepano", "obsidianmd"],
]);

function ownerOf(repository: string) {
  const owner = repository.toLowerCase().split("/")[0];
  return SAME_OWNER.get(owner) ?? owner;
}

export type CopyRow = {
  name: string;
  description: string;
  // owner/name as GitHub writes it today.
  repository: string;
};

function namesOf({ name, formerNames = [] }: ListedSkill) {
  return [name, ...formerNames];
}

// How many owners other than the publisher keep a copy of the skill.
export function countOwners(skill: ListedSkill, rows: CopyRow[]) {
  const names = new Set(namesOf(skill));
  const openings = skill.openings.map((opening) => opening.toLowerCase());
  const owners = new Set(
    rows
      .filter(({ name, description, repository }) => {
        if (
          !names.has(name.toLowerCase()) ||
          FORKS.has(repository.toLowerCase())
        ) {
          return false;
        }
        const text = versionText(description).toLowerCase();
        return openings.some((opening) => text.startsWith(opening));
      })
      .map(({ repository }) => ownerOf(repository))
  );
  owners.delete(ownerOf(skill.repo));
  return owners.size;
}

export function rankByOwners<Skill extends { name: string; owners: number }>(
  skills: Skill[],
  limit = BEST_SKILLS_SHOWN
) {
  return [...skills]
    .sort((a, b) => b.owners - a.owners || (a.name < b.name ? -1 : 1))
    .slice(0, limit);
}

const ALL_SKILLS: ListedSkill[] = [...RANKED_SKILLS, ...TASK_SKILLS];

const REVALIDATE_SECONDS = 86400;
// Longer than every opening above.
const DESCRIPTION_READ = 120;

const fetchCopies = unstable_cache(
  async () => {
    const name = sql<string>`lower(${skillsTable.name})`;
    const [rows, originals] = await Promise.all([
      db
        .selectDistinct({
          name,
          description: sql<string>`left(btrim(${skillsTable.description}), ${sql.raw(String(DESCRIPTION_READ))})`,
          url: reposTable.url,
        })
        .from(skillsTable)
        .innerJoin(reposTable, eq(skillsTable.repoId, reposTable.id))
        .where(inArray(name, ALL_SKILLS.flatMap(namesOf))),
      db
        .select({ id: skillsTable.id, indexable: skillsTable.indexable })
        .from(skillsTable)
        .where(
          inArray(
            skillsTable.id,
            ALL_SKILLS.map(({ id }) => id)
          )
        ),
    ]);
    const copies = rows.map(({ url, ...row }) => ({
      ...row,
      repository: currentRepoId(url),
    }));
    return {
      owners: Object.fromEntries(
        ALL_SKILLS.map((skill) => [skill.name, countOwners(skill, copies)])
      ),
      originals,
    };
  },
  ["best-claude-skills", BEST_SKILLS_REVIEWED],
  { revalidate: REVALIDATE_SECONDS }
);

// Every listed skill that still has a page here, with its count. The page is
// the publisher's skill when search engines are offered it, then the page of
// the name, then the publisher's skill all the same.
export async function fetchBestSkills() {
  const { owners, originals } = await fetchCopies();
  const indexable = new Map(originals.map((row) => [row.id, row.indexable]));

  const withPage = async <Skill extends ListedSkill>(skill: Skill) => {
    const slug = indexable.get(skill.id)
      ? null
      : await findSkillNameSlug(skill.name);
    const href = slug
      ? skillNamePath(slug)
      : indexable.has(skill.id)
        ? skillPath(skill.id)
        : null;
    const count = owners[skill.name] ?? 0;
    return href && count > 0 ? [{ ...skill, owners: count, href }] : [];
  };

  const [ranked, others] = await Promise.all([
    Promise.all(RANKED_SKILLS.map(withPage)),
    Promise.all(TASK_SKILLS.map(withPage)),
  ]);
  return {
    ranking: rankByOwners(ranked.flat()),
    byName: new Map(
      [...ranked.flat(), ...others.flat()].map((skill) => [skill.name, skill])
    ),
  };
}
