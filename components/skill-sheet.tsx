import { IntentLink } from "@/components/intent-link";
import { skillNamePath } from "@/lib/skill-names";
import type { CSSProperties } from "react";

type SkillSheetProps = {
  sheet: {
    slug: string;
    description: string;
    primaryRepoId: string;
    stars: number;
  };
  className?: string;
  // The sheet's tilt in the fan and when it is dealt.
  angle: string;
  delay: string;
};

// A skill drawn as the file it is: frontmatter on top, instructions below.
export function SkillSheet({
  sheet,
  className = "",
  angle,
  delay,
}: SkillSheetProps) {
  return (
    <IntentLink
      className={`skill-sheet absolute flex h-84 w-62 flex-col rounded-lg bg-card p-5 text-foreground shadow-[0_24px_48px_-16px_rgba(0,0,0,0.55)] outline-offset-4 focus-visible:outline-2 focus-visible:outline-brand-bright ${className}`}
      href={skillNamePath(sheet.slug)}
      style={
        { "--sheet-angle": angle, "--sheet-delay": delay } as CSSProperties
      }
    >
      <span className="block font-mono text-xs leading-5 text-muted-foreground">
        <span className="block">---</span>
        <span className="block truncate">
          name: <span className="font-semibold text-brand">{sheet.slug}</span>
        </span>
        <span className="line-clamp-4">
          description:{" "}
          <span className="text-foreground">{sheet.description}</span>
        </span>
        <span className="block">---</span>
      </span>
      <span className="mt-3 block truncate font-display text-xl font-semibold tracking-tight">
        # {sheet.slug}
      </span>
      {/* Stands in for the instructions. */}
      <span aria-hidden="true" className="mt-3 block space-y-2">
        <span className="block h-1.5 w-full rounded-full bg-foreground/10" />
        <span className="block h-1.5 w-11/12 rounded-full bg-foreground/10" />
        <span className="block h-1.5 w-2/3 rounded-full bg-foreground/10" />
      </span>
      <span className="mt-auto flex justify-between gap-3 border-t border-line pt-3 text-xs text-muted-foreground">
        <span className="truncate">{sheet.primaryRepoId}</span>
        <span className="shrink-0 tabular-nums">
          ★ {sheet.stars.toLocaleString("en-US")}
        </span>
      </span>
    </IntentLink>
  );
}
