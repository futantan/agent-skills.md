import { IntentLink } from "@/components/intent-link";
import { repoPath } from "@/lib/skill-seo";

type RepoCardProps = {
  repo: {
    id: string;
    stars: number;
    skillCount: number;
    ownerAvatarUrl: string | null;
  };
};

// A plain link, like the skills hub: the pages that use it list many repos.
export function RepoCard({ repo }: RepoCardProps) {
  return (
    <IntentLink
      className="group flex h-full items-center gap-4 rounded-2xl border border-border/40 bg-card/50 p-4 transition hover:border-border hover:bg-card"
      href={repoPath(repo.id)}
    >
      {repo.ownerAvatarUrl ? (
        <img
          alt=""
          className="h-10 w-10 shrink-0 rounded-full border border-border/70 object-cover"
          height={40}
          loading="lazy"
          src={repo.ownerAvatarUrl}
          width={40}
        />
      ) : null}
      <span className="min-w-0">
        <span className="block truncate font-semibold text-foreground group-hover:text-primary">
          {repo.id}
        </span>
        <span className="mt-1 block text-xs text-muted-foreground">
          {repo.skillCount} skills · ★ {repo.stars.toLocaleString("en-US")}
        </span>
      </span>
    </IntentLink>
  );
}
