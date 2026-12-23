import { JsonLd } from "@/components/json-ld";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { fetchIndexableRepos } from "@/lib/browse-queries";
import { pageMetadata } from "@/lib/page-metadata";
import { repoPath } from "@/lib/skill-seo";
import { itemListJsonLd } from "@/lib/structured-data";
import type { Metadata } from "next";

// Rendered on request: the build has no route to the database. The query
// behind it is cached for an hour.
export const dynamic = "force-dynamic";

const DESCRIPTION =
  "GitHub repositories that publish Agent Skills, ranked by stars. Open one to read its skills and install them with one command.";

export const metadata: Metadata = {
  ...pageMetadata({
    title: "Agent Skills Repositories on GitHub",
    description: DESCRIPTION,
    path: "/repos",
  }),
  alternates: { canonical: "/repos" },
};

export default async function ReposPage() {
  const repos = await fetchIndexableRepos();

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <SiteHeader />

      <main className="mx-auto container flex-1 px-6 py-10 sm:py-14">
        <JsonLd
          data={itemListJsonLd(
            repos.map(({ id }) => ({ name: id, path: repoPath(id) }))
          )}
        />
        <div className="mb-10 max-w-2xl">
          <h1 className="text-3xl font-semibold tracking-tight text-foreground sm:text-5xl">
            Agent Skills repositories
          </h1>
          <p className="mt-3 text-sm leading-6 text-muted-foreground sm:mt-4 sm:text-base sm:leading-7">
            {DESCRIPTION}
          </p>
        </div>

        {/* Plain links, like the skills hub: this page lists every repo. */}
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {repos.map((repo) => (
            <li key={repo.id}>
              <a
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
                    {repo.skillCount} skills · ★{" "}
                    {repo.stars.toLocaleString("en-US")}
                  </span>
                </span>
              </a>
            </li>
          ))}
        </ul>
      </main>

      <SiteFooter />
    </div>
  );
}
