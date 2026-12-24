import { CopyTextButton } from "@/components/copy-button";
import type { ReactNode } from "react";

// The contents of a file, on paper; commands go in a CommandBlock. A block that scrolls sideways instead of widening the page.
export function CodeBlock({
  children,
  label,
  wrap = false,
  copy = false,
}: {
  children: string;
  label?: string;
  // For prose inside code, such as a long description: wrap, do not scroll.
  wrap?: boolean;
  // For a file the reader takes away, such as a template. Needs a label.
  copy?: boolean;
}) {
  return (
    <figure className="not-prose my-6">
      {label ? (
        <figcaption className="mb-2 flex items-center justify-between gap-3 font-mono text-xs text-muted-foreground">
          <span className="min-w-0 wrap-anywhere">{label}</span>
          {copy ? <CopyTextButton kind="File" value={children} /> : null}
        </figcaption>
      ) : null}
      <pre
        className={`rounded-xl border border-line bg-card px-4 py-3.5 font-mono text-sm leading-6 text-foreground [font-variant-ligatures:none] ${
          wrap ? "wrap-break-word whitespace-pre-wrap" : "overflow-x-auto"
        }`}
      >
        <code>{children}</code>
      </pre>
    </figure>
  );
}

// A table that scrolls inside its own box on a narrow screen.
export function TableScroll({ children }: { children: ReactNode }) {
  return (
    <div className="not-prose my-6 overflow-x-auto rounded-xl border border-line">
      <table className="w-full min-w-136 border-collapse text-left text-sm leading-6 [&_code]:font-mono [&_code]:text-[0.8125rem] [&_code]:[font-variant-ligatures:none] [&_td]:border-t [&_td]:border-line [&_td]:px-4 [&_td]:py-3 [&_td]:align-top [&_td]:text-foreground/80 [&_th]:bg-foreground/3 [&_th]:px-4 [&_th]:py-2.5 [&_th]:font-semibold [&_th]:text-foreground [&_tbody_th]:border-t [&_tbody_th]:border-line [&_tbody_th]:bg-transparent [&_tbody_th]:align-top">
        {children}
      </table>
    </div>
  );
}

export function Ext({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a href={href} rel="noopener noreferrer" target="_blank">
      {children}
    </a>
  );
}
