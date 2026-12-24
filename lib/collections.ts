import { summarize } from "./skill-seo";

// How a skill gets into a collection. Terms are whole words or phrases,
// compared without letter case or punctuation, so "ui design" finds
// "UI/design" and "seo" does not find "Seoul".
export type CollectionRule = {
  // Found in the skill's name.
  nameTerms: string[];
  // Found in the skill's name or its description.
  terms: string[];
  tags?: string[];
  categories?: string[];
  // Found in the name or description: the skill stays out, whatever matched.
  exclude?: string[];
  // Decided by hand after reading the results. Dropped repositories are mostly
  // products whose skills only serve their own codebase.
  pin?: string[];
  drop?: string[];
  dropRepos?: string[];
};

export type Collection = {
  slug: string;
  // Short label for links and the breadcrumb.
  name: string;
  // The page's h1.
  heading: string;
  title: string;
  description: string;
  intro: string;
  rule: CollectionRule;
};

type Matchable = {
  id: string;
  repoId: string;
  name: string;
  description: string;
  category: string | null;
  tags: string[];
};

// Lower case words separated and surrounded by single spaces.
function normalize(text: string) {
  return ` ${text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim()} `;
}

// Every rule is tried on every skill, so a skill is normalized once for all.
const normalizedSkills = new WeakMap<
  Matchable,
  { name: string; text: string }
>();

function normalizeSkill(skill: Matchable) {
  const known = normalizedSkills.get(skill) ?? {
    name: normalize(skill.name),
    text: normalize(`${skill.name} ${skill.description}`),
  };
  normalizedSkills.set(skill, known);
  return known;
}

function hasAnyTerm(normalized: string, terms: string[]) {
  return terms.some((term) => normalized.includes(normalize(term)));
}

function hasAnyLabel(labels: (string | null)[], wanted: string[] = []) {
  const lower = wanted.map((label) => label.toLowerCase());
  return labels.some(
    (label) => label !== null && lower.includes(label.trim().toLowerCase())
  );
}

export function matchesCollection(skill: Matchable, rule: CollectionRule) {
  if (rule.pin?.includes(skill.id)) {
    return true;
  }
  if (rule.drop?.includes(skill.id) || rule.dropRepos?.includes(skill.repoId)) {
    return false;
  }
  const { name, text } = normalizeSkill(skill);
  if (hasAnyTerm(text, rule.exclude ?? [])) {
    return false;
  }
  return (
    hasAnyTerm(name, rule.nameTerms) ||
    hasAnyTerm(text, rule.terms) ||
    hasAnyLabel(skill.tags, rule.tags) ||
    hasAnyLabel([skill.category], rule.categories)
  );
}

export const COLLECTION_SKILL_LIMIT = 40;
export const COLLECTION_REPOSITORY_LIMIT = 5;

// A collection with fewer skills than this is not published.
export const COLLECTION_MIN_SKILLS = 8;

type Rankable = {
  id: string;
  name: string;
  repoId: string;
  repoUrl: string;
  stars: number;
  copies: number;
};

// A renamed repository is stored under two ids with one url.
function repositoryKey({ repoUrl }: { repoUrl: string }) {
  return repoUrl.toLowerCase();
}

function skillNameKey(name: string) {
  return name.trim().toLowerCase();
}

// Most starred repository first, then the skill more repositories copied. A
// skill name is listed once, since popular skills are republished under their
// own name, and one repository gets a few rows, so it cannot fill the page.
export function pickCollectionSkills<Skill extends Rankable>(
  skills: Skill[],
  {
    perRepository = COLLECTION_REPOSITORY_LIMIT,
    limit = COLLECTION_SKILL_LIMIT,
  } = {}
) {
  const ranked = [...skills].sort(
    (a, b) =>
      b.stars - a.stars ||
      b.copies - a.copies ||
      (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)
  );
  const names = new Set<string>();
  const taken = new Map<string, number>();
  return ranked
    .filter((skill) => {
      const name = skillNameKey(skill.name);
      const repository = repositoryKey(skill);
      const count = taken.get(repository) ?? 0;
      if (names.has(name) || count >= perRepository) {
        return false;
      }
      names.add(name);
      taken.set(repository, count + 1);
      return true;
    })
    .slice(0, limit);
}

// Repositories with matching skills the table leaves out, largest first. A
// skill left out because its name is already in the table does not count.
export function repositoriesWithMore<Skill extends Rankable>(
  matched: Skill[],
  shown: Skill[],
  limit: number
) {
  const shownNames = new Set(shown.map(({ name }) => skillNameKey(name)));
  const hidden = new Map<string, { repoId: string; count: number }>();
  for (const skill of matched) {
    if (shownNames.has(skillNameKey(skill.name))) {
      continue;
    }
    const key = repositoryKey(skill);
    const entry = hidden.get(key) ?? { repoId: skill.repoId, count: 0 };
    hidden.set(key, { ...entry, count: entry.count + 1 });
  }
  return [...hidden.values()]
    .sort((a, b) => b.count - a.count || (a.repoId < b.repoId ? -1 : 1))
    .slice(0, limit);
}

const ONE_LINE_LENGTH = 150;

// The first sentence of a description, for one table cell. Some stored
// descriptions are what a YAML parser left of a longer value: a block scalar
// header alone, or a quoted string cut at its first line break.
export function oneLine(description: string) {
  const text = description
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^[|>][+\-\d]*$/, "")
    .replace(/^(['"])(?!.*\1$)/, "");
  const sentenceEnd = text.search(/[.!?](\s|$)|。/);
  const sentence = sentenceEnd > 0 ? text.slice(0, sentenceEnd + 1) : text;
  return summarize(sentence, ONE_LINE_LENGTH);
}

export function collectionPath(slug: string) {
  return `/collections/${slug}`;
}

export const COLLECTIONS_PATH = "/collections";

export const COLLECTIONS: Collection[] = [
  {
    slug: "trading",
    name: "Trading",
    heading: "Claude skills for trading: stocks, crypto and backtesting",
    title: "Claude Trading Skills: Stocks, Crypto and Backtesting",
    description:
      "Compare Claude and agent skills for trading: stock screeners, backtesting, crypto market data and portfolio analysis, with stars, size and license.",
    intro:
      "Trading skills give an agent a fixed procedure for market work: screening stocks against a named method such as CANSLIM, backtesting a strategy, or pulling prices from an exchange API. The useful ones name their data source and state their rules in numbers, so a result can be checked, and a backtesting skill is worth more when it warns about look-ahead bias and trading costs. A thin one only tells the model to analyze the market. None of them is financial advice.",
    rule: {
      nameTerms: [
        "trading",
        "trader",
        "backtest",
        "backtesting",
        "backtester",
        "stock",
        "stocks",
        "dividend",
        "screener",
        "portfolio manager",
      ],
      terms: [
        "trading",
        "backtest",
        "backtests",
        "backtesting",
        "stock market",
        "stocks",
        "us stock",
        "equities",
        "technical analysis",
        "cryptocurrency",
        "cryptocurrencies",
        "forex",
        "dividend",
        "hedge fund",
        "investment portfolios",
        "etf",
        "etfs",
      ],
      exclude: ["trading card", "trading cards", "card game", "card games"],
      drop: [
        "composiohq/awesome-claude-skills/Coinbase Automation",
        "eng0ai/eng0-template-skills/financial-deep-research",
      ],
      dropRepos: ["onekeyhq/app-monorepo"],
    },
  },
  {
    slug: "design",
    name: "Design",
    heading: "Claude design skills for UI, UX and frontend work",
    title: "Claude Design Skills: UI, UX and Frontend Design",
    description:
      "Compare Claude and agent skills for design: frontend design, UI and UX review, design systems and Figma to code, with stars, size and license.",
    intro:
      "Design skills steer an agent away from the default look of generated interfaces: they set typography, color and spacing rules, review a page against interface guidelines, build a design system, or turn a Figma file into code. A useful one is specific, with named fonts, token scales or a checklist it reviews against, and says when it applies. A thin one repeats that the result should be modern and beautiful.",
    rule: {
      nameTerms: [
        "frontend design",
        "ui design",
        "ux design",
        "ui ux",
        "web design",
        "webdesign",
        "design system",
        "visual design",
        "ux",
        "ui designer",
        "frontend designer",
        "interaction design",
        "mobile design",
        "canvas design",
        "brand guidelines",
        "design critique",
        "design md",
        "figma",
      ],
      terms: [
        "ui design",
        "ux design",
        "ui ux",
        "frontend design",
        "design system",
        "design systems",
        "visual design",
        "visual designs",
        "web design",
        "interface design",
        "design tokens",
        "design critique",
        "design direction",
        "graphic design",
      ],
      exclude: ["api design", "database design", "system design"],
      drop: [
        "affaan-m/ECC/design-system",
        "affaan-m/everything-claude-code/frontend-design-direction",
        "danielmiessler/LifeOS/Art",
        "danielmiessler/LifeOS/ArtDirection",
        "danielmiessler/LifeOS/HTML",
        "danielmiessler/LifeOS/Presentation",
        "vudovn/ag-kit/frontend-architecture",
        "epicenterhq/epicenter/ui-design",
      ],
      dropRepos: [
        "n8n-io/n8n",
        "supabase/supabase",
        "metabase/metabase",
        "getsentry/sentry",
        "posthog/posthog",
        "mastra-ai/mastra",
        "novuhq/novu",
        "anomalyco/opencode",
      ],
    },
  },
  {
    slug: "marketing",
    name: "Marketing",
    heading: "Claude marketing skills for copywriting, SEO and social content",
    title: "Claude Marketing Skills: Copywriting, SEO and Social Content",
    description:
      "Compare Claude and agent skills for marketing: copywriting, SEO audits, ad creative, campaigns and social content, with stars, size and license.",
    intro:
      "Marketing skills hold the working method for one job: writing or editing copy, auditing a page for SEO, planning a campaign, producing ad variations, or drafting social posts in a brand's voice. The useful ones start from your product, audience and existing copy and bring frameworks and examples for the channel. A thin one is a single prompt that returns copy any product could use.",
    rule: {
      nameTerms: [
        "marketing",
        "seo",
        "copywriting",
        "ad creative",
        "ads",
        "cro",
        "social content",
        "brand voice",
        "content strategy",
        "newsletter",
      ],
      terms: [
        "marketing",
        "copywriting",
        "seo",
        "social media",
        "ad copy",
        "content strategy",
        "email marketing",
        "brand voice",
        "search engine optimization",
      ],
      categories: ["marketing", "marketing-skill"],
      drop: [
        "affaan-m/everything-claude-code/seo",
        "nextlevelbuilder/ui-ux-pro-max-skill/design",
        "composiohq/awesome-claude-skills/image-enhancer",
        "patchy631/ai-engineering-hub/brightdata-web-mcp",
        "anthropics/knowledge-work-plugins/compliance-check",
        "davila7/claude-code-templates/product-manager-toolkit",
        "alirezarezvani/claude-skills/ai-decision-authority",
        "mastra-ai/mastra/content-writer-agent",
        "jimliu/baoyu-skills/baoyu-xhs-images",
        "Jeffallan/claude-skills/nextjs-developer",
        "vudovn/ag-kit/frontend-design",
        "dammyjay93/interface-design/interface-design",
        "zebbern/claude-code-guide/nextjs-developer",
        "letta-ai/letta-code/acquiring-skills",
        "addyosmani/web-quality-skills/web-quality-audit",
        "apify/agent-skills/apify-ultimate-scraper",
      ],
      dropRepos: [
        "lobehub/lobehub",
        "leonardomso/33-js-concepts",
        "tldraw/tldraw",
        "novuhq/novu",
      ],
    },
  },
  {
    slug: "academic-research",
    name: "Academic research",
    heading:
      "Academic research skills for Claude: papers, literature review and scientific writing",
    title: "Academic Research Skills: Papers and Literature Review",
    description:
      "Compare Claude and agent skills for academic research: literature review, arXiv and PubMed search, paper writing and peer review, with stars and size.",
    intro:
      "These skills cover the paper workflow: searching arXiv and PubMed, running a literature review, drafting and revising a manuscript, reviewing a paper, and preparing posters or talks. A useful one names the databases it searches and makes the agent check each reference against its source, because invented citations are the common failure. A thin one asks for an academic tone and little else.",
    rule: {
      nameTerms: [
        "paper",
        "papers",
        "arxiv",
        "literature review",
        "scientific writing",
        "citation",
        "peer review",
        "academic",
        "scholarly",
      ],
      terms: [
        "academic paper",
        "academic papers",
        "academic databases",
        "academic research",
        "academic writing",
        "academic english",
        "literature review",
        "literature reviews",
        "research paper",
        "research papers",
        "scientific writing",
        "scientific manuscripts",
        "scientific papers",
        "manuscript",
        "manuscripts",
        "arxiv",
        "pubmed",
        "peer review",
        "systematic review",
        "scholarly",
        "ml papers",
        "research posters",
        "research talks",
        "bibtex",
        "dissertation",
      ],
      drop: [
        "affaan-m/everything-claude-code/scientific-thinking-literature-review",
        "trailofbits/skills/crypto-protocol-diagram",
        "patchy631/ai-engineering-hub/hugging-face-paper-publisher",
        "davila7/claude-code-templates/research-engineer",
        "danielmiessler/LifeOS/Research",
        "huggingface/skills/hf-cli",
        "paramchoudhary/resumeskills/academic-cv-builder",
        "cclank/news-aggregator-skill/news-aggregator-skill",
        "rand/cc-polymath/discover-research",
        "lyndonkl/claude/synthesis-and-analogy",
        "terrylica/cc-skills/firecrawl-research-patterns",
        "forsonny/The-Crucible-Writing-System-For-Claude/crucible-editor",
        "aktsmm/agent-skills/book-writing-workspace",
        "Jst-Well-Dan/Skill-Box/statistical-analysis",
      ],
    },
  },
  {
    slug: "blender-3d",
    name: "3D and Blender",
    heading:
      "Blender and 3D skills for Claude: Three.js, React Three Fiber and modeling",
    title: "Blender and 3D Skills for Claude: Three.js, R3F and Modeling",
    description:
      "Compare Claude and agent skills for 3D work: Blender, Three.js, React Three Fiber, OpenSCAD and 3D modeling, with stars, size and license.",
    intro:
      "Skills for 3D work. Most of them cover Three.js and React Three Fiber on the web (scenes, lighting, animation, materials), and a few drive Blender or OpenSCAD for modeling, rigging and inspection. A useful one carries the API details and working code for the library it names. A thin one lists 3D concepts the model already knows.",
    rule: {
      nameTerms: ["blender", "3d", "threejs", "three", "r3f", "openscad"],
      terms: [
        "blender",
        "three js",
        "threejs",
        "react three fiber",
        "r3f",
        "openscad",
        "3d modeling",
        "3d model",
        "3d models",
        "3d web",
        "3d graphics",
        "3d game",
        "3d games",
        "3d experiences",
        "3d printing",
      ],
      drop: [
        "affaan-m/everything-claude-code/remotion-video-creation",
        "pollinations/pollinations/model-management",
      ],
    },
  },
  {
    slug: "documents",
    name: "Documents",
    heading: "Claude skills for PDF, Word, Excel and PowerPoint files",
    title: "Claude Document Skills: PDF, DOCX, XLSX and PPTX",
    description:
      "Compare Claude and agent skills for documents: reading, creating and converting PDF, Word, Excel and PowerPoint files, with stars, size and license.",
    intro:
      "Document skills let an agent read, create and edit office files: PDF, Word (.docx), Excel (.xlsx) and PowerPoint (.pptx), and convert between them and Markdown. The useful ones ship scripts, name the libraries they call and deal with the hard cases such as PDF forms, tracked changes and spreadsheet formulas. A thin one says to create a document and leaves the method to the model.",
    rule: {
      nameTerms: [
        "pdf",
        "docx",
        "pptx",
        "xlsx",
        "excel",
        "powerpoint",
        "spreadsheet",
        "spreadsheets",
        "word",
      ],
      terms: [
        "pdf files",
        "pdf file",
        "pdfs",
        "docx",
        "pptx",
        "xlsx",
        "word documents",
        "word document",
        "excel",
        "powerpoint",
      ],
      drop: [
        "openclaw/openclaw/summarize",
        "affaan-m/everything-claude-code/nutrient-document-processing",
        "K-Dense-AI/scientific-agent-skills/literature-review",
        "K-Dense-AI/scientific-agent-skills/open-notebook",
        "anthropics/knowledge-work-plugins/instrument-data-to-allotrope",
        "alirezarezvani/claude-skills/book-to-skill",
        "mastra-ai/mastra/spreadsheet-agent",
        "danielmiessler/LifeOS/Presentation",
        "czlonkowski/n8n-skills/n8n-binary-and-data",
        "zebbern/claude-code-guide/dataset-quality-audit",
        "zebbern/claude-code-guide/regression-modeler",
        "huangwb8/chineseresearchlatex/paper-select-journal",
        "doccker/cc-use-exp/cc-streaming-export-safety",
        "ailabs-393/ai-labs-claude-skills/finance-manager",
        "oaustegard/claude-skills/exploring-data",
        "aktsmm/agent-skills/drawio-diagram-forge",
        "IHKREDDY/agent-skills/data-analysis",
      ],
    },
  },
  {
    slug: "video",
    name: "Video",
    heading: "Claude video skills: Remotion, FFmpeg and editing",
    title: "Claude Video Skills: Remotion, FFmpeg and Video Editing",
    description:
      "Compare Claude and agent skills for video: Remotion, FFmpeg, AI video generation, editing and transcripts, with stars, size and license.",
    intro:
      "Video skills cover programmatic video in React with Remotion, cutting and converting with FFmpeg, AI video generation, and fetching transcripts and subtitles. A useful one contains the exact commands or component code and says what the tool cannot do. A thin one describes video editing in general terms and leaves the agent to guess the flags.",
    rule: {
      nameTerms: ["remotion", "video", "videos", "ffmpeg", "youtube"],
      terms: [
        "remotion",
        "ffmpeg",
        "video editing",
        "video generation",
        "video production",
        "text to video",
        "subtitles",
      ],
      drop: [
        "openclaw/openclaw/summarize",
        "affaan-m/everything-claude-code/remotion-video-creation",
        "coreyhaines31/marketingskills/image",
        "K-Dense-AI/scientific-agent-skills/open-notebook",
        "yeachan-heo/oh-my-claudecode/ketchup-video",
        "jimliu/baoyu-skills/baoyu-post-to-x",
        "jimliu/baoyu-skills/baoyu-post-to-weibo",
        "danielmiessler/LifeOS/AudioEditor",
        "danielmiessler/LifeOS/ExtractWisdom",
        "danielmiessler/LifeOS/StudioLights",
        "pollinations/pollinations/polli-video",
        "davepoon/buildwithclaude/tiktok-automation",
        "digitalsamba/claude-code-video-toolkit/acestep",
        "digitalsamba/claude-code-video-toolkit/elevenlabs",
        "danielmiessler/LifeOS/HyperFrames",
        "triggerdotdev/trigger.dev/trigger-dev-tasks",
        "civitai/civitai/civitai-orchestration",
        "WhiteTowerAI/imagine-skill/imagine-prompt",
      ],
      // Remotion's own repository mostly holds skills for working on Remotion.
      pin: [
        "remotion-dev/remotion/remotion-interactivity",
        "remotion-dev/remotion/remotion-markup",
        "remotion-dev/remotion/remotion-saas",
      ],
      dropRepos: ["remotion-dev/remotion"],
    },
  },
  {
    slug: "writing",
    name: "Writing",
    heading: "Claude writing skills: humanize AI text, edit and draft",
    title: "Claude Writing Skills: Humanize AI Text, Edit and Draft",
    description:
      "Compare Claude and agent skills for writing: humanizing AI text, copy editing, matching a writing style and drafting articles, with stars and size.",
    intro:
      "Writing skills make an agent draft and edit prose to a standard: removing the patterns that mark text as AI-written, matching a writing style, or structuring an article or blog post. A useful one lists the specific patterns to remove or rules to follow, with before and after examples. A thin one says to write naturally and stops there.",
    rule: {
      nameTerms: [
        "humanizer",
        "humanize",
        "copy editing",
        "article writing",
        "article writer",
        "writing style",
        "blog",
        "proofread",
        "proofreading",
        "prose",
        "ghostwriter",
      ],
      terms: [
        "humanize",
        "humanizer",
        "ai writing",
        "ai generated text",
        "ai generated writing",
        "ai generated jargon",
        "signs of ai",
        "ai patterns",
        "human sounding",
        "writing style",
        "writing styles",
        "blog post",
        "blog posts",
        "ghostwriting",
        "proofread",
        "proofreading",
        "clear writing",
        "long form content",
      ],
      exclude: ["code smells"],
      drop: [
        "mastra-ai/mastra/content-writer-agent",
        "everyinc/compound-engineering-plugin/ce-proof",
        "danielmiessler/LifeOS/Brand",
        "danielmiessler/LifeOS/VideoEssay",
        "openprose/prose/open-prose",
        "Roasbeef/claude-files/slide-creator",
        "dragosroua/claude-content-skills/astro-cta-injector",
        "iails01/skills/jina-reader",
        "danielmiessler/LifeOS/Trim",
        "tomique34/claude-skill-creator/tomique-linkedin-copywriter",
      ],
      dropRepos: [
        "electron/electron",
        "tldraw/tldraw",
        "metabase/metabase",
        "vectorize-io/hindsight",
        "pipecat-ai/pipecat",
        "agenta-ai/agenta",
      ],
    },
  },
  {
    slug: "game-development",
    name: "Game development",
    heading: "Claude game development skills for Godot, Unity and web games",
    title: "Claude Game Development Skills: Godot, Unity and Web Games",
    description:
      "Compare Claude and agent skills for game development: Godot, Unity, Unreal, browser games, game design and asset pipelines, with stars and size.",
    intro:
      "Game development skills carry engine practice for Godot, Unity and Unreal and for browser games built on Canvas or WebGL, along with game design and art pipelines. A useful one is tied to an engine and shows its patterns in code, such as signals, ECS or state machines. A thin one restates general game design advice.",
    rule: {
      nameTerms: [
        "game",
        "games",
        "gamedev",
        "godot",
        "unity",
        "unreal",
        "phaser",
      ],
      terms: [
        "game development",
        "game design",
        "game engine",
        "game engines",
        "godot",
        "unreal engine",
        "phaser",
        "gamedev",
      ],
      drop: [
        "mindrally/skills/c-sharp",
        "dylantarre/animation-principles/3d-spatial",
        "gked2121/claude-skills/game-strategy-simulator",
        "ssdeanx/AI-Skills/icon-generator",
      ],
    },
  },
  {
    slug: "resume-job-search",
    name: "Resume and job search",
    heading: "Claude skills for resumes, cover letters and job search",
    title: "Claude Skills for Resumes, Cover Letters and Job Search",
    description:
      "Compare Claude and agent skills for job seekers: resume and CV tailoring, cover letters, LinkedIn profiles and interview practice, with stars and size.",
    intro:
      "These skills help with a job application: tailoring a resume or CV to a posting, writing the cover letter, reworking a LinkedIn profile and practicing interview answers. A useful one starts from the posting and your own history, asks for what is missing, and forbids making up experience or numbers. Several here never mention that last rule, so read every line before you send it. A thin one returns polished phrases that any applicant could use.",
    rule: {
      nameTerms: [
        "resume builder",
        "resume manager",
        "resume tailor",
        "resume formatter",
        "resume writer",
        "resume optimizer",
        "resume generator",
        "cover letter",
        "cv",
        "job search",
        "job application",
        "interview prep",
        "interview coach",
        "linkedin profile",
        "salary negotiation",
        "career",
      ],
      terms: [
        "cover letter",
        "cover letters",
        "tailored resumes",
        "resume writing",
        "optimize resumes",
        "job search",
        "job seekers",
        "job interview",
        "job interviews",
        "mock interview",
        "mock interviews",
        "linkedin profile",
      ],
      // One repository gets five rows: these two make room for its skills that
      // more people need.
      drop: [
        "paramchoudhary/resumeskills/academic-cv-builder",
        "paramchoudhary/resumeskills/executive-resume-writer",
      ],
    },
  },
  {
    slug: "app-development",
    name: "App development",
    heading:
      "Claude skills for mobile app development: iOS, Android, React Native and Flutter",
    title: "Claude Skills for App Development: iOS, Android, Flutter",
    description:
      "Compare Claude and agent skills for mobile apps: SwiftUI, Jetpack Compose, React Native, Expo, Flutter and store releases, with stars and size.",
    intro:
      "Mobile skills cover native iOS work in Swift and SwiftUI, Android work in Kotlin and Jetpack Compose, cross-platform apps in React Native, Expo and Flutter, and the last steps: running the app in a simulator and preparing a store release. A useful one names the platform version it was written for and has the agent build and run the app, because mobile APIs change every year and older code still looks right. A thin one lists general advice on small screens.",
    rule: {
      nameTerms: [
        "ios",
        "swiftui",
        "swift",
        "android",
        "kotlin",
        "react native",
        "expo",
        "flutter",
        "mobile",
        "jetpack compose",
        "app store",
        "app stores",
      ],
      terms: [
        "swiftui",
        "react native",
        "flutter",
        "jetpack compose",
        "compose multiplatform",
        "mobile app development",
        "ios app",
        "ios apps",
        "android app",
        "android apps",
        "app store optimization",
        "xcodebuildmcp",
      ],
      exclude: ["malware", "reverse engineering", "spring boot"],
      drop: [
        "garrytan/gstack/ios-clean",
        "garrytan/gstack/ios-sync",
        "emilkowalski/skills/mobile-native",
        "sickn33/agentic-awesome-skills/frontend-mobile-development-component-scaffold",
        "anthropics/knowledge-work-plugins/zoom-video-sdk-flutter",
        "mukul975/Anthropic-Cybersecurity-Skills/analyzing-ios-app-security-with-objection",
        "davila7/claude-code-templates/ui-ux-pro-max",
        "nextlevelbuilder/ui-ux-pro-max-skill/ui-ux-pro-max",
        "davila7/claude-code-templates/senior-architect",
        "davila7/claude-code-templates/code-reviewer",
        "alirezarezvani/claude-skills/code-reviewer",
        "erkamyaman/unslop-anything/unslop-anything",
        "dimillian/skills/macos-menubar-tuist-app",
        "ovachiever/droid-tings/elevenlabs-agents",
        "salavender/antigravity-compound-engineering-plugin/mobile",
        "assistant-ui/skills/assistant-ui",
      ],
      dropRepos: [
        "openclaw/openclaw",
        "omacom/omarchy",
        "dotnet/maui",
        "rorkai/App-Store-Connect-CLI",
        "tencentblueking/bk-ci",
      ],
    },
  },
  {
    slug: "security",
    name: "Security review",
    heading: "Claude security skills for code audits and vulnerability review",
    title: "Claude Security Skills: Code Audits and Vulnerability Review",
    description:
      "Compare Claude and agent skills for security: vulnerability review, Semgrep and CodeQL, threat modeling and penetration testing, with stars and size.",
    intro:
      "Security skills turn an agent into a reviewer: auditing a diff or a codebase for vulnerabilities, running static analysis with Semgrep or CodeQL, threat modeling, and working through penetration testing checklists. A useful one names the vulnerability classes it looks for and how to confirm a finding, which keeps false alarms down. A thin one tells the model to check for security issues.",
    rule: {
      nameTerms: [
        "security",
        "vulnerability",
        "vulnerabilities",
        "pentest",
        "pentesting",
        "threat model",
        "threatmodel",
        "semgrep",
        "codeql",
        "owasp",
      ],
      terms: [
        "security review",
        "security audit",
        "security audits",
        "security vulnerabilities",
        "penetration testing",
        "owasp",
        "threat model",
        "threat modeling",
        "semgrep",
        "codeql",
      ],
      drop: [
        "affaan-m/everything-claude-code/security-bounty-hunter",
        "ruvnet/ruflo/V3 Security Overhaul",
        "sickn33/agentic-awesome-skills/ai-engineering-toolkit",
        "github/awesome-copilot/ai-prompt-engineering-safety-review",
        "davila7/claude-code-templates/best-practices",
        "danielmiessler/LifeOS/AnnualReports",
        "danielmiessler/LifeOS/Fabric",
        "danielmiessler/LifeOS/Hardening",
        "danielmiessler/LifeOS/RedTeam",
        "Jeffallan/claude-skills/code-reviewer",
        "jeffallan/claude-skills/test-master",
        "zebbern/claude-code-guide/audit-flow",
        "dimillian/skills/review-swarm",
        "parcadei/continuous-claude-v3/release",
        "davepoon/buildwithclaude/aurakit",
        "davepoon/buildwithclaude/security-guardrails",
        "microsoft/skills/azure-security-keyvault-keys-java",
        "microsoft/skills/azure-security-keyvault-secrets-java",
        "supabase/agent-skills/supabase",
        "onekeyhq/app-monorepo/1k-auditing-pre-release-security",
        "mrgoonie/claudekit-skills/repomix",
        "daymade/claude-code-skills/qa-expert",
        "OneWave-AI/claude-skills/code-review-pro",
        "smallnest/goskills/code-review",
        "tyrchen/claude-skills/codex-code-review",
      ],
      dropRepos: [
        "openclaw/openclaw",
        "getsentry/sentry",
        "PrefectHQ/fastmcp",
        "different-ai/openwork",
        "polarsource/polar",
        "firebase/firebase-tools",
        "jeremylongshore/tons-of-skills-marketplace",
      ],
    },
  },
];

export function findCollection(slug: string) {
  return COLLECTIONS.find((collection) => collection.slug === slug) ?? null;
}

// For the sitemap: the index and every collection page.
export const COLLECTION_PATHS = [
  COLLECTIONS_PATH,
  ...COLLECTIONS.map(({ slug }) => collectionPath(slug)),
];
