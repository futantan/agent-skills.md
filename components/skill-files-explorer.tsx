"use client";

import { client } from "@/lib/api/orpc";
import { repoFileLink, repoIdOfSkill } from "@/lib/skill-seo";
import { Download, FileText, Folder } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import ReactMarkdown, { defaultUrlTransform } from "react-markdown";
import remarkGfm from "remark-gfm";

type FileNode = {
  name: string;
  path: string;
  type: "file" | "dir";
  size?: number;
  children?: FileNode[];
};

type FilePreview =
  | {
      kind: "text";
      path: string;
      size: number;
      content: string;
    }
  | {
      kind: "binary" | "too_large";
      path: string;
      size: number;
      maxBytes?: number;
    };

type SkillFilesExplorerProps = {
  skillId: string;
  skillName: string;
  githubUrl: string;
  // The skill is gone from its repository: there is no folder to list or to
  // download, only the stored copy of SKILL.md, if any.
  removed?: boolean;
  initialPreview?: FilePreview | null;
  initialSelectedPath?: string | null;
};

const READER_EVENTS = [
  "pointermove",
  "pointerdown",
  "keydown",
  "touchstart",
  "wheel",
  "scroll",
] as const;

// True once the page has seen a pointer, a key, a touch or a scroll. Most
// views of a skill page are scripts that leave within seconds without any.
function useReaderPresent() {
  const [present, setPresent] = useState(false);

  useEffect(() => {
    if (present) {
      return;
    }
    const seen = () => setPresent(true);
    for (const event of READER_EVENTS) {
      window.addEventListener(event, seen, { passive: true });
    }
    return () => {
      for (const event of READER_EVENTS) {
        window.removeEventListener(event, seen);
      }
    };
  }, [present]);

  return present;
}

export function SkillFilesExplorer({
  skillId,
  skillName,
  githubUrl,
  removed = false,
  initialPreview = null,
  initialSelectedPath = null,
}: SkillFilesExplorerProps) {
  const downloadId = skillId
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
  const [root, setRoot] = useState<FileNode | null>(null);
  const [treeLoading, setTreeLoading] = useState(!removed);
  const [selectedPath, setSelectedPath] = useState<string | null>(
    initialSelectedPath
  );
  const [preview, setPreview] = useState<FilePreview | null>(initialPreview);
  const [previewLoading, setPreviewLoading] = useState(false);
  const readerPresent = useReaderPresent();

  const handleSelectFile = useCallback(
    async (node: FileNode) => {
      if (node.type !== "file") {
        return;
      }
      setSelectedPath(node.path);
      setPreview(null);
      setPreviewLoading(true);

      try {
        const data = (await client.skills.file({
          id: skillId,
          path: node.path,
        })) as FilePreview;
        setPreview(data);
      } catch {
        // The panel below links to GitHub instead.
      } finally {
        setPreviewLoading(false);
      }
    },
    [skillId]
  );

  // The tree costs the site a GitHub request for each repository, so it
  // waits for a reader. The SKILL.md shown at first comes with the page.
  useEffect(() => {
    if (!readerPresent || removed) {
      return;
    }
    let mounted = true;
    const loadTree = async () => {
      setTreeLoading(true);
      try {
        const data = (await client.skills.tree({ id: skillId })) as {
          root: FileNode;
        };
        setRoot(data.root);
      } catch {
        // The browser is optional: the body and the GitHub link stand alone.
      } finally {
        if (mounted) {
          setTreeLoading(false);
        }
      }
    };

    loadTree();
    return () => {
      mounted = false;
    };
  }, [readerPresent, removed, skillId]);

  useEffect(() => {
    if (!root || selectedPath) {
      return;
    }
    const skillFile = findFileByName(root, "SKILL.md");
    if (skillFile) {
      void handleSelectFile(skillFile);
    }
  }, [handleSelectFile, root, selectedPath]);

  const showTree = treeLoading || root;

  return (
    <section>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2
            className="scroll-mt-20 font-display text-2xl font-semibold tracking-tight text-foreground"
            id="skill-files"
          >
            Skill Files
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {removed
              ? `${skillName} is no longer in its repository.`
              : `The files that make up ${skillName}.`}
          </p>
        </div>
        {/* A form, not a link: crawlers follow links and each zip costs a
            GitHub request per file. */}
        {removed ? null : (
          <form action={`/api/skills/download/${downloadId}`} method="post">
            <button
              className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-lg border border-line bg-card px-3.5 text-sm font-semibold text-foreground transition-colors hover:border-brand hover:text-brand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
              type="submit"
            >
              <Download aria-hidden="true" className="size-4" />
              Download Skill
            </button>
          </form>
        )}
      </div>

      {/* One window: the folder on the left, the open file on the right. */}
      <div
        className={`mt-4 overflow-clip rounded-xl border border-line bg-card ${
          showTree ? "xl:grid xl:grid-cols-[13rem_minmax(0,1fr)]" : ""
        }`}
      >
        {showTree ? (
          // A fixed height below xl, so the file under it stays in place when
          // the tree arrives.
          <div className="border-line bg-foreground/3 p-3 max-xl:h-36 max-xl:overflow-y-auto max-xl:border-b xl:border-r">
            <div className="xl:sticky xl:top-18 xl:max-h-[calc(100vh-6rem)] xl:overflow-y-auto">
              {root ? (
                <TreeNode
                  node={root}
                  depth={0}
                  onSelect={handleSelectFile}
                  selectedPath={selectedPath}
                />
              ) : (
                <p className="text-sm text-muted-foreground">
                  Loading file tree…
                </p>
              )}
            </div>
          </div>
        ) : null}

        <div className="min-w-0">
          {previewLoading ? (
            <p className="p-5 text-sm text-muted-foreground">
              Loading file preview…
            </p>
          ) : preview ? (
            <FilePreviewPanel preview={preview} skillId={skillId} />
          ) : removed ? (
            <p className="p-5 text-sm text-muted-foreground sm:p-6">
              No copy of its SKILL.md was stored here before it was removed.
            </p>
          ) : (
            <a
              className="group flex items-center justify-between gap-4 p-5 text-sm text-foreground sm:p-6"
              href={githubUrl}
              rel="noopener noreferrer"
              target="_blank"
            >
              <span className="min-w-0">
                Read the full instructions for {skillName} on GitHub.
              </span>
              <span className="shrink-0 font-semibold text-brand group-hover:underline">
                View on GitHub
              </span>
            </a>
          )}
        </div>
      </div>
    </section>
  );
}

type TreeNodeProps = {
  node: FileNode;
  depth: number;
  onSelect: (node: FileNode) => void;
  selectedPath: string | null;
};

function TreeNode({ node, depth, onSelect, selectedPath }: TreeNodeProps) {
  const padding = depth === 0 ? "" : "pl-2";

  if (node.type === "dir") {
    return (
      <details className={`group ${padding}`} open={depth === 0}>
        <summary className="cursor-pointer list-none text-sm font-semibold text-foreground">
          <span className="inline-flex items-center gap-2">
            <Folder className="h-4 w-4 text-brand" />
            {node.name}
          </span>
        </summary>
        <div className="mt-1.5 ml-2 space-y-0.5 border-l border-line pl-2">
          {node.children?.map((child) => (
            <TreeNode
              key={child.path}
              node={child}
              depth={depth + 1}
              onSelect={onSelect}
              selectedPath={selectedPath}
            />
          ))}
        </div>
      </details>
    );
  }

  const isActive = selectedPath === node.path;
  return (
    <button
      className={`flex w-full items-center gap-2 rounded-md px-2 py-1 text-left text-sm transition ${
        isActive
          ? "bg-brand/12 font-semibold text-foreground"
          : "text-foreground/75 hover:bg-foreground/5 hover:text-foreground"
      }`}
      onClick={() => onSelect(node)}
      type="button"
    >
      <FileText className="size-4 shrink-0 text-muted-foreground" />
      <span className="truncate">{node.name}</span>
    </button>
  );
}

function FilePreviewPanel({
  preview,
  skillId,
}: {
  preview: FilePreview;
  skillId: string;
}) {
  if (preview.kind === "text") {
    const isMarkdown = preview.path.toLowerCase().endsWith(".md");
    const markdownContent = isMarkdown
      ? stripFrontmatter(preview.content)
      : preview.content;

    return (
      <div>
        <p className="truncate border-b border-line px-5 py-2.5 font-mono text-[13px] text-muted-foreground sm:px-8">
          {preview.path}
        </p>

        {isMarkdown ? (
          <article className="prose prose-neutral max-w-[72ch] min-w-0 wrap-break-word px-5 py-6 sm:px-8 sm:py-8 prose-headings:scroll-mt-20 prose-headings:font-display prose-headings:font-semibold prose-headings:tracking-tight prose-headings:text-foreground prose-h2:text-[1.75rem] prose-h3:text-[1.375rem] prose-h4:text-lg prose-p:text-foreground/85 prose-li:text-foreground/85 prose-a:text-brand prose-a:decoration-brand/40 prose-a:underline-offset-4 hover:prose-a:decoration-brand prose-strong:text-foreground prose-code:wrap-break-word prose-code:rounded prose-code:bg-foreground/6 prose-code:px-1.5 prose-code:py-0.5 prose-code:font-medium prose-code:text-foreground prose-code:before:content-none prose-code:after:content-none prose-pre:overflow-x-auto prose-pre:rounded-lg prose-pre:border prose-pre:border-line prose-pre:bg-foreground/3 prose-pre:text-foreground [&_pre_code]:bg-transparent [&_pre_code]:p-0 [&_pre_code]:font-normal prose-blockquote:border-l-2 prose-blockquote:border-brand prose-blockquote:font-normal prose-li:marker:text-brand prose-hr:border-line prose-img:max-w-full prose-table:block prose-table:w-full prose-table:overflow-x-auto prose-td:border-line [&>:first-child]:mt-0">
            <ReactMarkdown
              remarkPlugins={[remarkGfm]}
              urlTransform={(url, key) =>
                repoFileLink(
                  repoIdOfSkill(skillId) ?? skillId,
                  preview.path,
                  defaultUrlTransform(url),
                  key === "src" ? "raw" : "blob"
                )
              }
              components={{
                h1: ({ children, ...props }) => <h2 {...props}>{children}</h2>,
                h2: ({ children, ...props }) => <h3 {...props}>{children}</h3>,
                h3: ({ children, ...props }) => <h4 {...props}>{children}</h4>,
              }}
            >
              {markdownContent}
            </ReactMarkdown>
          </article>
        ) : (
          <pre className="max-h-[70vh] overflow-auto whitespace-pre-wrap wrap-break-word px-5 py-5 font-mono text-[13px] sm:px-8 leading-relaxed text-foreground">
            {preview.content}
          </pre>
        )}
      </div>
    );
  }

  if (preview.kind === "too_large") {
    return (
      <p className="p-5 text-sm text-muted-foreground">
        This file is too large to preview ({formatBytes(preview.size)}).
        Download the folder to view it locally.
      </p>
    );
  }

  return (
    <p className="p-5 text-sm text-muted-foreground">
      This file is binary ({formatBytes(preview.size)}). Download the folder to
      view it locally.
    </p>
  );
}

function formatBytes(value: number) {
  if (value < 1024) {
    return `${value} B`;
  }
  if (value < 1024 * 1024) {
    return `${(value / 1024).toFixed(1)} KB`;
  }
  return `${(value / (1024 * 1024)).toFixed(1)} MB`;
}

function stripFrontmatter(value: string) {
  const frontmatterPattern = /^---\s*\n[\s\S]*?\n---\s*\n?/;
  return value.replace(frontmatterPattern, "");
}

function findFileByName(node: FileNode, name: string): FileNode | null {
  if (node.type === "file" && node.name === name) {
    return node;
  }
  if (!node.children?.length) {
    return null;
  }
  for (const child of node.children) {
    const match = findFileByName(child, name);
    if (match) {
      return match;
    }
  }
  return null;
}
