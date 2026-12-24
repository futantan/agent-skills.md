import { resolveSkillsPath } from "./skill-path";
import type { ParsedSkill } from "./types";

type ParsedRepo = {
  owner: string;
  repo: string;
  skillsPath?: string;
};

type SkillFrontmatter = {
  name?: string;
  description?: string;
  metadata?: Record<string, string>;
};

type FetchOptions = {
  token?: string;
  skillsPath?: string;
};

type FetchResult = {
  skills: ParsedSkill[];
  skillsPath: string;
};

type GitHubContent = {
  type: "file" | "dir";
  name: string;
  path: string;
  content?: string;
};

type GitHubTreeResponse = {
  tree: Array<{ path: string; type: string; mode?: string }>;
};

const SYMLINK_MODE = "120000";

const API_BASE = "https://api.github.com";

// A sync spends one request per SKILL.md. Past this count it cannot finish
// inside GitHub's hourly quota, so the repo is refused before the first one.
export const MAX_SKILL_FILES_PER_REPO = 3000;

// Every SKILL.md below a folder, shallowest first. When two files declare the
// same skill the caller keeps the first, and a translation or a plugin's copy
// of a skill sits deeper than the original. A symlink is left out: it is a
// second address of a file, and its body cannot be fetched under that address.
export function skillFilePaths(
  tree: GitHubTreeResponse["tree"],
  basePath: string
) {
  const prefix = basePath ? `${basePath}/` : "";
  const depth = (path: string) => path.split("/").length;
  return tree
    .filter(
      (item) =>
        item.type === "blob" &&
        item.mode !== SYMLINK_MODE &&
        item.path.endsWith("/SKILL.md") &&
        item.path.startsWith(prefix)
    )
    .map((item) => item.path)
    .sort(
      (left, right) =>
        depth(left) - depth(right) || (left < right ? -1 : left > right ? 1 : 0)
    );
}

export class GitHubRequestError extends Error {
  readonly status: number;

  constructor(url: string, status: number, statusText: string) {
    super(`Failed to fetch ${url}: ${status} ${statusText}`);
    this.name = "GitHubRequestError";
    this.status = status;
  }
}

// Only a 404 means "not there". A rate limit or a server error says nothing
// about the repo, so it ends the sync instead of reading as a missing skill.
const nullIfMissing = (error: unknown) => {
  if (error instanceof GitHubRequestError && error.status === 404) {
    return null;
  }
  throw error;
};

function shouldIncludeInternalSkills() {
  const value = process.env.INSTALL_INTERNAL_SKILLS?.trim().toLowerCase();
  return value === "1" || value === "true";
}

function buildSkill(
  frontmatter: SkillFrontmatter,
  repo: ParsedRepo
): ParsedSkill | null {
  if (!frontmatter.name || !frontmatter.description) {
    return null;
  }

  const internalFlag = frontmatter.metadata?.internal?.toLowerCase();
  if (internalFlag === "true" && !shouldIncludeInternalSkills()) {
    return null;
  }

  return {
    id: `${repo.owner}/${repo.repo}/${frontmatter.name}`,
    name: frontmatter.name,
    description: frontmatter.description,
    category: frontmatter.metadata?.category ?? "Uncategorized",
    tags: parseTags(frontmatter.metadata?.tags),
    author: buildAuthor(frontmatter.metadata?.author, repo.owner),
  };
}

export async function fetchSkillsFromRepo(
  repoInput: string,
  options: FetchOptions = {}
): Promise<FetchResult> {
  const repo = parseGitHubRepo(repoInput);
  if (!repo) {
    throw new Error("Invalid GitHub repository URL");
  }

  const headers = options.token
    ? { Authorization: `Bearer ${options.token}` }
    : undefined;

  // Only consider it an explicit path if there's actually a path specified
  // (not just a branch reference like /tree/main)
  const effectiveSkillsPath = options.skillsPath ?? repo.skillsPath;
  const hasExplicitPath =
    effectiveSkillsPath !== undefined && effectiveSkillsPath !== "";
  const requestedPath = resolveSkillsPath(effectiveSkillsPath);
  const fetchDir = async (path: string, allowFailure: boolean) => {
    const pathSegment = path ? `/${path}` : "";
    const request = getJson(
      `${API_BASE}/repos/${repo.owner}/${repo.repo}/contents${pathSegment}`,
      headers
    );
    return allowFailure ? request.catch(nullIfMissing) : request;
  };

  const fetchDefaultBranch = async () => {
    const data = await getJson(
      `${API_BASE}/repos/${repo.owner}/${repo.repo}`,
      headers
    ).catch(nullIfMissing);
    const branch = data?.default_branch;
    return typeof branch === "string" && branch.trim() ? branch : "main";
  };

  let basePath = requestedPath;
  let skillsDir = await fetchDir(basePath, !hasExplicitPath);

  if (!skillsDir && !hasExplicitPath && requestedPath === "skills") {
    basePath = "";
    skillsDir = await fetchDir(basePath, true);
  }

  const skills: ParsedSkill[] = [];
  const readPaths = new Set<string>();
  const fetchSkillFile = async (path: string) => {
    readPaths.add(path);
    const skillFile = await getJson(
      `${API_BASE}/repos/${repo.owner}/${repo.repo}/contents/${path}`,
      headers
    ).catch(nullIfMissing);
    if (!skillFile || skillFile.type !== "file" || !skillFile.content) {
      return null;
    }

    const content = Buffer.from(skillFile.content, "base64").toString("utf-8");
    const frontmatter = parseFrontmatter(content);
    return buildSkill(frontmatter, repo);
  };

  const baseSkillPath = basePath ? `${basePath}/SKILL.md` : "SKILL.md";
  const baseSkill = await fetchSkillFile(baseSkillPath);
  if (baseSkill) {
    skills.push(baseSkill);
  }

  if (!Array.isArray(skillsDir)) {
    return { skills, skillsPath: basePath };
  }

  const skillDirs = skillsDir.filter(
    (item: GitHubContent) => item.type === "dir"
  );

  for (const dir of skillDirs) {
    const skillRoot = basePath ? `${basePath}/${dir.name}` : dir.name;
    const skill = await fetchSkillFile(`${skillRoot}/SKILL.md`);
    if (skill) {
      skills.push(skill);
    }
  }

  // The folders above hold the skills of most repositories. Without an
  // explicit path the tree is read too, for skills that sit deeper: grouped
  // by topic, inside plugins, or moved since the last sync.
  if (!hasExplicitPath) {
    const defaultBranch = await fetchDefaultBranch();
    const tree = await getJson(
      `${API_BASE}/repos/${repo.owner}/${repo.repo}/git/trees/${defaultBranch}?recursive=1`,
      headers
    ).catch(nullIfMissing);

    const treeItems = (tree as GitHubTreeResponse | null)?.tree ?? [];
    const skillPaths = skillFilePaths(treeItems, basePath).filter(
      (path) => !readPaths.has(path)
    );

    if (skillPaths.length > MAX_SKILL_FILES_PER_REPO) {
      // Too many to read: the folders' skills stand, if there are any.
      if (!skills.length) {
        throw new Error(
          `${repo.owner}/${repo.repo} has ${skillPaths.length} skills, more than one sync can fetch.`
        );
      }
      return { skills, skillsPath: basePath };
    }

    for (const skillPath of skillPaths) {
      const skill = await fetchSkillFile(skillPath);
      if (skill) {
        skills.push(skill);
      }
    }
  }

  return { skills, skillsPath: basePath };
}

export function parseGitHubRepo(input: string): ParsedRepo | null {
  const trimmed = input.trim().replace(/\.git$/, "");
  const directMatch = /^([\w.-]+)\/([\w.-]+)(?:\/(.+))?$/.exec(trimmed);
  if (directMatch) {
    const rawPath = directMatch[3];
    return {
      owner: directMatch[1],
      repo: directMatch[2],
      skillsPath: rawPath ? resolveSkillsPath(rawPath) : undefined,
    };
  }

  try {
    const url = new URL(trimmed);
    if (url.hostname !== "github.com") {
      return null;
    }
    const parts = url.pathname.replace(/^\/+/, "").split("/").filter(Boolean);
    if (parts.length < 2) {
      return null;
    }

    const owner = parts[0];
    const repo = parts[1];
    let skillsPath: string | undefined;

    if (parts[2] === "tree" || parts[2] === "blob") {
      const pathSegments = parts.slice(4);
      if (parts[2] === "blob" && pathSegments.length) {
        const last = pathSegments[pathSegments.length - 1];
        if (last.toLowerCase() === "skill.md" || last.includes(".")) {
          pathSegments.pop();
        }
      }
      if (pathSegments.length) {
        skillsPath = resolveSkillsPath(pathSegments.join("/"));
      } else {
        // Explicitly set to undefined when /tree/branch or /blob/branch has no path
        // This ensures the fallback to root directory works correctly
        skillsPath = undefined;
      }
    }

    return { owner, repo, skillsPath };
  } catch {
    return null;
  }
}

export function parseFrontmatter(contents: string): SkillFrontmatter {
  const lines = contents.split("\n");
  if (lines[0]?.trim() !== "---") {
    return {};
  }

  const frontmatterLines: string[] = [];
  for (let i = 1; i < lines.length; i += 1) {
    const line = lines[i];
    if (line.trim() === "---") {
      break;
    }
    frontmatterLines.push(line);
  }

  return parseYaml(frontmatterLines.join("\n"));
}

// The header of a YAML block scalar, such as `|`, `>-` or `|2+`: the value is
// the indented lines that follow.
const BLOCK_SCALAR_HEADER = /^[|>][+\-\d]*$/;

function parseYaml(source: string): SkillFrontmatter {
  const result: SkillFrontmatter = {};
  const metadata: Record<string, string> = {};
  let inMetadata = false;
  // The description while its later lines are being read: the lines of a
  // block scalar, or a plain or quoted value that goes on over indented
  // lines. Both are joined into one paragraph, because a description is
  // shown as one.
  let description: { block: boolean; lines: string[] } | null = null;

  const closeDescription = () => {
    if (description) {
      const text = description.lines.filter(Boolean).join(" ");
      result.description = description.block ? text : readFlowScalar(text);
      description = null;
    }
  };

  for (const rawLine of source.split("\n")) {
    const indentMatch = rawLine.match(/^(\s*)/);
    const indent = indentMatch ? indentMatch[1].length : 0;
    const line = rawLine.trim();

    if (description) {
      if (!line || indent > 0) {
        description.lines.push(line);
        if (!description.block && isClosedQuote(description.lines)) {
          closeDescription();
        }
        continue;
      }
      closeDescription();
    }

    if (!line || line.startsWith("#")) {
      continue;
    }

    const separatorIndex = line.indexOf(":");

    if (separatorIndex === -1) {
      continue;
    }

    const key = line.slice(0, separatorIndex).trim();
    const value = line.slice(separatorIndex + 1).trim();

    if (indent === 0) {
      inMetadata = key === "metadata" && value === "";
      if (key === "name") {
        result.name = stripQuotes(value);
      } else if (key === "description") {
        if (BLOCK_SCALAR_HEADER.test(value)) {
          description = { block: true, lines: [] };
        } else {
          description = { block: false, lines: [value] };
          if (isClosedQuote(description.lines)) {
            closeDescription();
          }
        }
      }
    } else if (inMetadata) {
      metadata[key] = stripQuotes(value);
    }
  }

  closeDescription();

  if (Object.keys(metadata).length) {
    result.metadata = metadata;
  }

  return result;
}

// A whole quoted scalar, with an optional comment after it.
const DOUBLE_QUOTED = /^"((?:[^"\\]|\\.)*)"\s*(?:#.*)?$/;
const SINGLE_QUOTED = /^'((?:[^']|'')*)'\s*(?:#.*)?$/;

// What a backslash escape stands for in a double-quoted scalar. A backslash
// before the joining space is a line that ended in one: no break at all.
const DOUBLE_QUOTED_ESCAPES: Record<string, string> = {
  '"': '"',
  "\\": "\\",
  "/": "/",
  n: " ",
  t: " ",
  r: "",
  " ": "",
};

// Whether the lines read so far are a quoted value whose closing quote has
// come, so nothing after them belongs to it.
function isClosedQuote(lines: string[]) {
  const text = lines.filter(Boolean).join(" ");
  return DOUBLE_QUOTED.test(text) || SINGLE_QUOTED.test(text);
}

// The text of a plain or quoted value, its lines already joined.
function readFlowScalar(text: string): string {
  const double = text.match(DOUBLE_QUOTED);
  if (double) {
    return double[1].replace(
      /\\(.)/g,
      (escape, character: string) => DOUBLE_QUOTED_ESCAPES[character] ?? escape
    );
  }
  const single = text.match(SINGLE_QUOTED);
  if (single) {
    return single[1].replaceAll("''", "'");
  }
  // A lone opening quote never closes: show the text without it.
  const opensOnly = /^["']/.test(text) && !text.includes(text[0], 1);
  return opensOnly ? text.slice(1) : stripQuotes(text);
}

function stripQuotes(value: string): string {
  if (
    (value.startsWith('"') && value.endsWith('"')) ||
    (value.startsWith("'") && value.endsWith("'"))
  ) {
    return value.slice(1, -1);
  }
  return value;
}

function parseTags(rawTags?: string): string[] {
  if (!rawTags) {
    return [];
  }
  // A YAML list on one line, such as [code review, "ci"]: only its commas
  // separate tags.
  const list = rawTags.trim().match(/^\[(.*)\]$/);
  return (list ? list[1].split(",") : rawTags.split(/[,\s]+/))
    .map((tag) => tag.trim().replace(/^(["'])(.*)\1$/, "$2"))
    // A lone dash or an empty [] names nothing.
    .filter((tag) => /[\p{L}\p{N}]/u.test(tag));
}

function buildAuthor(metadataAuthor: string | undefined, owner: string) {
  if (!metadataAuthor && !owner) {
    return undefined;
  }

  const handle =
    metadataAuthor && /^[\w-]+$/.test(metadataAuthor) ? metadataAuthor : owner;
  const name = metadataAuthor ?? owner;
  const url = metadataAuthor?.startsWith("http")
    ? metadataAuthor
    : `https://github.com/${handle}`;

  return {
    name,
    url,
    avatarUrl: `https://avatars.githubusercontent.com/${handle}`,
  };
}

async function getJson(url: string, headers?: Record<string, string>) {
  const response = await fetch(url, {
    headers: {
      Accept: "application/vnd.github+json",
      "User-Agent": "agent-skills",
      ...headers,
    },
  });
  if (!response.ok) {
    await response.text();
    throw new GitHubRequestError(url, response.status, response.statusText);
  }
  return response.json();
}
