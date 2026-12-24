import { IntentLink } from "@/components/intent-link";
import { skillPath } from "@/lib/skill-seo";
import { Skill } from "@/lib/types";
import { GitFork, Star } from "lucide-react";

export function SkillCard({ skill }: { skill: Skill }) {
  const repoStars = skill.repoStars ?? 0;
  const repoForks = skill.repoForks ?? 0;

  return (
    <IntentLink
      className="group flex h-full flex-col rounded-xl border border-line bg-card p-5 transition-colors hover:border-brand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
      href={skillPath(skill.id)}
    >
      <span className="flex items-center gap-3">
        {skill.authorAvatarUrl ? (
          <img
            alt=""
            className="size-9 shrink-0 rounded-full border border-line object-cover"
            height={36}
            loading="lazy"
            src={skill.authorAvatarUrl}
            width={36}
          />
        ) : null}
        <span className="min-w-0">
          <h3 className="truncate font-display text-lg leading-6 font-semibold tracking-tight text-foreground group-hover:text-brand">
            {skill.name}
          </h3>
          <span className="block truncate text-[13px] text-muted-foreground">
            {skill.repoId}
          </span>
        </span>
      </span>

      <span className="mt-3 line-clamp-3 text-sm leading-5.5 wrap-break-word text-foreground/75">
        {skill.description}
      </span>

      <span className="mt-auto flex items-center gap-4 pt-4 text-[13px] text-muted-foreground tabular-nums">
        <span className="inline-flex shrink-0 items-center gap-1.5">
          <Star aria-hidden="true" className="size-3.5 text-brand" />
          <span className="sr-only">Stars: </span>
          {repoStars.toLocaleString("en-US")}
        </span>
        {repoForks > 0 ? (
          <span className="inline-flex shrink-0 items-center gap-1.5">
            <GitFork aria-hidden="true" className="size-3.5" />
            <span className="sr-only">Forks: </span>
            {repoForks.toLocaleString("en-US")}
          </span>
        ) : null}
        {skill.tags.length > 0 ? (
          <span className="min-w-0 truncate">
            {skill.tags
              .slice(0, 4)
              .map((tag: string) => `#${tag}`)
              .join(" ")}
          </span>
        ) : null}
      </span>
    </IntentLink>
  );
}
