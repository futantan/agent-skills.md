import { CopyTextButton } from "@/components/copy-button";

// Shell commands to paste into a terminal, one per line.
export function CommandBlock({
  children,
  label = "Terminal",
}: {
  children: string;
  label?: string;
}) {
  return (
    <div className="not-prose overflow-hidden rounded-xl bg-ink text-ink-foreground">
      <div className="flex items-center justify-between gap-3 border-b border-ink-line py-2 pr-3 pl-4 sm:pl-5">
        <span className="min-w-0 truncate font-mono text-[13px] text-ink-muted">
          {label}
        </span>
        <CopyTextButton kind="Command" value={children} />
      </div>
      <pre className="space-y-1 px-4 py-4 font-mono text-sm leading-6 [font-variant-ligatures:none] sm:px-5">
        {children.split("\n").map((line) => (
          <span key={line} className="flex gap-3">
            <span aria-hidden="true" className="text-brand-bright select-none">
              $
            </span>
            <code className="min-w-0 whitespace-pre-wrap wrap-anywhere">
              {line}
            </code>
          </span>
        ))}
      </pre>
    </div>
  );
}
