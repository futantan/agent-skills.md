import { JsonLd } from "@/components/json-ld";
import { PageIntro } from "@/components/page-intro";
import { RepoRow } from "@/components/repo-row";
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

      <main className="mx-auto container flex-1 px-4 py-8 sm:px-6 sm:py-10">
        <JsonLd
          data={itemListJsonLd(
            repos.map(({ id }) => ({ name: id, path: repoPath(id) }))
          )}
        />
        <PageIntro
          meta={`${repos.length.toLocaleString("en-US")} repositories`}
          title="Agent Skills repositories"
        >
          <p>{DESCRIPTION}</p>
        </PageIntro>

        {/* Plain links, like the skills hub: this page lists every repo. */}
        <ul className="mt-10 grid grid-cols-1 gap-x-10 border-b border-line sm:grid-cols-2 lg:grid-cols-3">
          {repos.map((repo) => (
            <li key={repo.id} className="min-w-0 border-t border-line">
              <RepoRow repo={repo} />
            </li>
          ))}
        </ul>
      </main>

      <SiteFooter />
    </div>
  );
}
