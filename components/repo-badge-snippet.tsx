import { CopyTextButton } from "@/components/copy-button";
import { badgePath } from "@/lib/badge";
import { absoluteUrl } from "@/lib/site-config";
import { repoPath } from "@/lib/skill-seo";

// For the repository's maintainers: the badge and the Markdown that puts it
// in a README. `repoId` is the id the repository page is served under.
export function RepoBadgeSnippet({ repoId }: { repoId: string }) {
  const badge = badgePath(repoId);
  const markdown = `[![Agent Skills](${absoluteUrl(badge)})](${absoluteUrl(repoPath(repoId))})`;

  return (
    <section className="mt-14 grid gap-x-10 gap-y-5 border-t border-line pt-8 pb-6 lg:grid-cols-2 lg:items-center">
      <div className="min-w-0">
        <h2 className="font-display text-2xl font-semibold tracking-tight text-foreground">
          Add a badge to your README
        </h2>
        <p className="mt-2 max-w-[60ch] text-[15px] leading-6 wrap-break-word text-foreground/80">
          Maintain {repoId}? The badge shows how many of its skills are listed
          here and links to this page.
        </p>
      </div>
      <div className="min-w-0 overflow-hidden rounded-xl bg-ink text-ink-foreground">
        <div className="flex items-center justify-between gap-3 border-b border-ink-line py-2 pr-3 pl-4 sm:pl-5">
          <img
            alt={`Agent Skills badge for ${repoId}`}
            className="h-5 w-auto min-w-0"
            height={20}
            loading="lazy"
            src={badge}
          />
          <CopyTextButton kind="Badge" value={markdown} />
        </div>
        <pre className="px-4 py-4 font-mono text-[13px] leading-5.5 whitespace-pre-wrap wrap-anywhere sm:px-5">
          <code>{markdown}</code>
        </pre>
      </div>
    </section>
  );
}
