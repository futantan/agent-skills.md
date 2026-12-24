"use client";

import { copyToClipboardWithMeta } from "@/components/copy-button";
import {
  IconBrandLinkedin,
  IconBrandX,
  IconCheck,
  IconCopy,
  IconLink,
} from "@tabler/icons-react";
import * as React from "react";

function useCopied() {
  const [hasCopied, setHasCopied] = React.useState(false);

  React.useEffect(() => {
    if (hasCopied) {
      const timer = setTimeout(() => setHasCopied(false), 2000);
      return () => clearTimeout(timer);
    }
  }, [hasCopied]);

  const copy = (value: string) => {
    copyToClipboardWithMeta(value);
    setHasCopied(true);
  };
  return [hasCopied, copy] as const;
}

const SHARE_BUTTON =
  "inline-flex h-11 items-center justify-center gap-2 rounded-full px-5 text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary max-sm:w-full";

type AuthorShareProps = {
  // The page's address, and the links that open X and LinkedIn with it.
  links: { url: string; x: string; linkedin: string };
};

export function AuthorShare({ links }: AuthorShareProps) {
  const [hasCopied, copy] = useCopied();

  return (
    <div className="flex flex-wrap gap-2.5">
      <a
        className={`${SHARE_BUTTON} bg-foreground text-background hover:bg-foreground/85`}
        href={links.x}
        rel="noopener noreferrer"
        target="_blank"
      >
        <IconBrandX aria-hidden="true" size={16} />
        Share on X
      </a>
      <a
        className={`${SHARE_BUTTON} border border-border bg-background text-foreground hover:border-primary/60 hover:text-primary`}
        href={links.linkedin}
        rel="noopener noreferrer"
        target="_blank"
      >
        <IconBrandLinkedin aria-hidden="true" size={18} />
        Share on LinkedIn
      </a>
      <button
        className={`${SHARE_BUTTON} border border-border bg-background text-foreground hover:border-primary/60 hover:text-primary`}
        onClick={() => copy(links.url)}
        type="button"
      >
        {hasCopied ? (
          <IconCheck aria-hidden="true" size={16} />
        ) : (
          <IconLink aria-hidden="true" size={16} />
        )}
        <span aria-live="polite">
          {hasCopied ? "Link copied" : "Copy link"}
        </span>
      </button>
    </div>
  );
}

// The Markdown that puts an author's card in a README, with a copy button.
export function AuthorCardSnippet({ markdown }: { markdown: string }) {
  const [hasCopied, copy] = useCopied();

  return (
    <div className="flex items-center gap-1 rounded-2xl border border-border/50 bg-muted/60 pr-2">
      <pre className="no-scrollbar min-w-0 flex-1 overflow-x-auto py-3.5 pl-4">
        <code className="font-mono text-[13px] leading-6 text-foreground">
          {markdown}
        </code>
      </pre>
      <button
        className="flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3 text-xs font-semibold text-foreground transition hover:bg-background hover:text-primary focus-visible:outline-2 focus-visible:outline-primary"
        onClick={() => copy(markdown)}
        type="button"
      >
        {hasCopied ? (
          <IconCheck aria-hidden="true" size={15} />
        ) : (
          <IconCopy aria-hidden="true" size={15} />
        )}
        <span aria-live="polite">{hasCopied ? "Copied" : "Copy"}</span>
      </button>
    </div>
  );
}
