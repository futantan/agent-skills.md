import { IntentLink } from "@/components/intent-link";
import { repoPath, skillPath, summarize } from "@/lib/skill-seo";

// A short list has room for the part of a description that says when to use the
// skill; a long one is for scanning.
const SHORT_LIST = 12;
const descriptionLength = (skills: number) =>
  skills <= SHORT_LIST ? 400 : 140;

// Every skill of a repository, paged; the repository's own page lists the
// indexable ones.
export function repoSkillsPath(repoId: string, page = 1) {
  const path = `${repoPath(repoId)}/all`;
  return page > 1 ? `${path}?page=${page}` : path;
}

type RepoSkillListProps = {
  skills: {
    id: string;
    name: string;
    description: string;
    // Other repositories that carry a copy.
    copyRepositories?: number;
  }[];
};

// Plain links and text, like the skills hub: a page lists up to 100 skills.
export function RepoSkillList({ skills }: RepoSkillListProps) {
  return (
    <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {skills.map((skill) => (
        <li key={skill.id}>
          <IntentLink
            className="group block h-full rounded-xl border border-line bg-card p-5 transition-colors hover:border-brand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
            href={skillPath(skill.id)}
          >
            <span className="block font-display text-lg leading-6 font-semibold tracking-tight wrap-anywhere text-foreground group-hover:text-brand">
              {skill.name}
            </span>
            <span className="mt-1.5 block text-sm leading-5.5 wrap-break-word text-foreground/75">
              {summarize(skill.description, descriptionLength(skills.length))}
            </span>
            {skill.copyRepositories ? (
              <span className="mt-3 block text-[13px] text-muted-foreground tabular-nums">
                {`Also in ${skill.copyRepositories.toLocaleString("en-US")} other ${skill.copyRepositories === 1 ? "repository" : "repositories"}`}
              </span>
            ) : null}
          </IntentLink>
        </li>
      ))}
    </ul>
  );
}
