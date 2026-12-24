"use client";

import { IconCheck, IconCopy } from "@tabler/icons-react";
import * as React from "react";

import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";

export function copyToClipboardWithMeta(value: string) {
  navigator.clipboard.writeText(value);
}

// The labelled button on a dark block, or on any surface it is the main action
// of.
export function CopyTextButton({
  value,
  label = "Copy",
}: {
  value: string;
  label?: string;
}) {
  const [hasCopied, setHasCopied] = React.useState(false);

  React.useEffect(() => {
    if (hasCopied) {
      const timer = setTimeout(() => setHasCopied(false), 2000);
      return () => clearTimeout(timer);
    }
  }, [hasCopied]);

  return (
    <button
      className="inline-flex h-8 min-w-24 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-md bg-brand-bright px-3 text-sm font-semibold text-ink transition-opacity hover:opacity-85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-bright"
      onClick={() => {
        copyToClipboardWithMeta(value);
        setHasCopied(true);
      }}
      type="button"
    >
      {hasCopied ? (
        <IconCheck aria-hidden="true" size={16} />
      ) : (
        <IconCopy aria-hidden="true" size={16} />
      )}
      <span aria-live="polite">{hasCopied ? "Copied" : label}</span>
    </button>
  );
}

export function CopyButton({
  value,
  className,
  variant = "ghost",
  tooltip = "Copy to Clipboard",
  ...props
}: React.ComponentProps<typeof Button> & {
  value: string;
  src?: string;
  tooltip?: string;
}) {
  const [hasCopied, setHasCopied] = React.useState(false);

  React.useEffect(() => {
    if (hasCopied) {
      const timer = setTimeout(() => setHasCopied(false), 2000);
      return () => clearTimeout(timer);
    }
  }, [hasCopied]);

  return (
    <Tooltip>
      {/* The trigger renders as the button: one inside it would be nested. */}
      <TooltipTrigger
        render={
          <Button
            data-slot="copy-button"
            data-copied={hasCopied}
            size="icon"
            variant={variant}
            className={cn(
              "bg-code absolute top-3 right-2 z-10 size-7 hover:opacity-100 focus-visible:opacity-100",
              className
            )}
            onClick={() => {
              copyToClipboardWithMeta(value);
              setHasCopied(true);
            }}
            {...props}
          />
        }
      >
        <span className="sr-only">Copy</span>
        {hasCopied ? <IconCheck /> : <IconCopy />}
      </TooltipTrigger>
      <TooltipContent>{hasCopied ? "Copied" : tooltip}</TooltipContent>
    </Tooltip>
  );
}
