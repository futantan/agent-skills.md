"use client";

import { copyToClipboardWithMeta } from "@/components/copy-button";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { badgePath } from "@/lib/badge";
import { absoluteUrl } from "@/lib/site-config";
import { repoPath } from "@/lib/skill-seo";
import { IconCheck, IconCopy } from "@tabler/icons-react";
import * as React from "react";

// For the repository's maintainers: the badge and the Markdown that puts it
// in a README. `repoId` is the id the repository page is served under.
export function RepoBadgeSnippet({ repoId }: { repoId: string }) {
  const [hasCopied, setHasCopied] = React.useState(false);

  React.useEffect(() => {
    if (hasCopied) {
      const timer = setTimeout(() => setHasCopied(false), 2000);
      return () => clearTimeout(timer);
    }
  }, [hasCopied]);

  const badge = badgePath(repoId);
  const markdown = `[![Agent Skills](${absoluteUrl(badge)})](${absoluteUrl(repoPath(repoId))})`;

  return (
    <section className="flex flex-col gap-4 py-6">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <div className="min-w-0">
          <h2 className="text-lg font-semibold text-foreground">
            Add a badge to your README
          </h2>
          <p className="mt-1 text-sm leading-6 wrap-break-word text-muted-foreground">
            Maintain {repoId}? The badge shows how many of its skills are listed
            here and links to this page.
          </p>
        </div>
        <img
          alt={`Agent Skills badge for ${repoId}`}
          className="h-5 w-auto shrink-0"
          height={20}
          loading="lazy"
          src={badge}
        />
      </div>
      <div className="flex items-center gap-1 rounded-2xl bg-[#f4f4f4] pr-2">
        <pre className="no-scrollbar min-w-0 flex-1 overflow-x-auto py-3.5 pl-4">
          <code className="font-mono text-sm leading-6 text-foreground">
            {markdown}
          </code>
        </pre>
        <Tooltip>
          <TooltipTrigger
            className="flex size-7 shrink-0 items-center justify-center opacity-70 hover:opacity-100 focus-visible:opacity-100"
            onClick={() => {
              copyToClipboardWithMeta(markdown);
              setHasCopied(true);
            }}
          >
            <span className="sr-only">Copy Markdown</span>
            {hasCopied ? <IconCheck size={16} /> : <IconCopy size={16} />}
          </TooltipTrigger>
          <TooltipContent>
            {hasCopied ? "Copied" : "Copy Markdown"}
          </TooltipContent>
        </Tooltip>
      </div>
    </section>
  );
}
