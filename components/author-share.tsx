"use client";

import {
  CopyTextButton,
  copyToClipboardWithMeta,
} from "@/components/copy-button";
import {
  IconBrandLinkedin,
  IconBrandX,
  IconCheck,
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
    copyToClipboardWithMeta(value, "Page link");
    setHasCopied(true);
  };
  return [hasCopied, copy] as const;
}

const SHARE_BUTTON =
  "inline-flex h-11 items-center justify-center gap-2 rounded-full px-5 text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand max-sm:w-full";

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
        className={`${SHARE_BUTTON} border border-line bg-background text-foreground hover:border-brand hover:text-brand`}
        href={links.linkedin}
        rel="noopener noreferrer"
        target="_blank"
      >
        <IconBrandLinkedin aria-hidden="true" size={18} />
        Share on LinkedIn
      </a>
      <button
        className={`${SHARE_BUTTON} border border-line bg-background text-foreground hover:border-brand hover:text-brand`}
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
  return (
    <div className="flex items-center gap-3 rounded-xl bg-ink pr-2 text-ink-foreground">
      <pre className="no-scrollbar min-w-0 flex-1 overflow-x-auto py-3 pl-4">
        <code className="font-mono text-[13px] leading-6">{markdown}</code>
      </pre>
      <CopyTextButton kind="Author card" value={markdown} />
    </div>
  );
}
