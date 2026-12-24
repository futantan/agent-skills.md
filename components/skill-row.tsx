import { IntentLink } from "@/components/intent-link";
import { skillPath } from "@/lib/skill-seo";
import type { Skill } from "@/lib/types";
import { Star } from "lucide-react";

// One line of the ranked list that opens the home page.
export function SkillRow({ skill, rank }: { skill: Skill; rank: number }) {
  return (
    <IntentLink
      className="ledger-row md:grid-cols-[2.25rem_minmax(0,14rem)_minmax(0,1fr)_auto]"
      href={skillPath(skill.id)}
    >
      <span className="ledger-rank">{rank}</span>
      <span className="min-w-0">
        <h3 className="ledger-name">{skill.name}</h3>
        <span className="ledger-source">{skill.repoId}</span>
      </span>
      <span className="ledger-text">{skill.description}</span>
      <span className="inline-flex items-center gap-1.5 text-sm font-medium text-foreground tabular-nums">
        <Star aria-hidden="true" className="size-3.5 text-brand" />
        <span className="sr-only">Stars: </span>
        {(skill.repoStars ?? 0).toLocaleString("en-US")}
      </span>
    </IntentLink>
  );
}
