import { IntentLink } from "@/components/intent-link";
import { repoPath } from "@/lib/skill-seo";

type RepoRowProps = {
  repo: {
    id: string;
    stars: number;
    skillCount: number;
    ownerAvatarUrl: string | null;
  };
};

// A plain link, like the skills hub: the page that uses it lists every repo.
export function RepoRow({ repo }: RepoRowProps) {
  return (
    <IntentLink
      className="group flex items-center gap-3 py-3 focus-visible:outline-2 focus-visible:outline-brand"
      href={repoPath(repo.id)}
    >
      {repo.ownerAvatarUrl ? (
        <img
          alt=""
          className="size-9 shrink-0 rounded-full border border-line bg-card object-cover"
          height={36}
          loading="lazy"
          src={repo.ownerAvatarUrl}
          width={36}
        />
      ) : null}
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[15px] font-semibold text-foreground transition-colors group-hover:text-brand">
          {repo.id}
        </span>
        <span className="block text-[13px] text-muted-foreground tabular-nums">
          {repo.skillCount} skills
        </span>
      </span>
      <span className="shrink-0 text-[13px] text-muted-foreground tabular-nums">
        ★ {repo.stars.toLocaleString("en-US")}
      </span>
    </IntentLink>
  );
}
