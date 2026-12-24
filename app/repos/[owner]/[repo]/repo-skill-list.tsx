import { IntentLink } from "@/components/intent-link";
import { repoPath, skillPath, summarize } from "@/lib/skill-seo";

const DESCRIPTION_PREVIEW_LENGTH = 140;

// Every skill of a repository, paged; the repository's own page lists the
// indexable ones.
export function repoSkillsPath(repoId: string, page = 1) {
  const path = `${repoPath(repoId)}/all`;
  return page > 1 ? `${path}?page=${page}` : path;
}

type RepoSkillListProps = {
  skills: { id: string; name: string; description: string }[];
};

// Plain links and text, like the skills hub: a page lists up to 100 skills.
export function RepoSkillList({ skills }: RepoSkillListProps) {
  return (
    <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {skills.map((skill) => (
        <li key={skill.id}>
          <IntentLink
            className="group block h-full rounded-2xl border border-border/40 bg-card/50 p-4 transition hover:border-border hover:bg-card"
            href={skillPath(skill.id)}
          >
            <span className="block font-semibold text-foreground group-hover:text-primary">
              {skill.name}
            </span>
            <span className="mt-1 block text-sm text-muted-foreground">
              {summarize(skill.description, DESCRIPTION_PREVIEW_LENGTH)}
            </span>
          </IntentLink>
        </li>
      ))}
    </ul>
  );
}
