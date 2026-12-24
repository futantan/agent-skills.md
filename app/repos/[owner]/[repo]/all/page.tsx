import { IntentLink } from "@/components/intent-link";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { PaginationNav } from "@/components/pagination-nav";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import {
  fetchRepoPage,
  fetchRepoSkillsPage,
  REPO_SKILLS_PAGE_SIZE,
  repoPageId,
} from "@/lib/browse-queries";
import { NOINDEX, pageMetadata } from "@/lib/page-metadata";
import { parseHubPage, repoPath } from "@/lib/skill-seo";
import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { RepoSkillList, repoSkillsPath } from "../repo-skill-list";

type RepoSkillsPageProps = {
  params: Promise<{ owner: string; repo: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

async function loadRepoSkills({ params, searchParams }: RepoSkillsPageProps) {
  const { owner, repo } = await params;
  const page = parseHubPage((await searchParams).page);
  if (!page) {
    return null;
  }

  const repoId = decodeURIComponent(`${owner}/${repo}`);
  const repoPage = await fetchRepoPage(repoId);
  if (!repoPage) {
    return null;
  }

  const skills = await fetchRepoSkillsPage(repoId, page);
  return skills.length > 0
    ? { repo: repoPage.repo, totalSkills: repoPage.totalSkills, skills, page }
    : null;
}

// The repository's own page is the one to index: this one repeats it and adds
// the skills that are noindex.
export async function generateMetadata(
  props: RepoSkillsPageProps
): Promise<Metadata> {
  const view = await loadRepoSkills(props);
  if (!view) {
    return { title: "Repository not found", robots: NOINDEX };
  }

  const { repo, totalSkills, page } = view;
  const title = `All ${repo.id} agent skills`;
  return {
    ...pageMetadata({
      title: page > 1 ? `${title}, Page ${page}` : title,
      description: `All ${totalSkills.toLocaleString("en-US")} agent skills found in ${repo.id} on GitHub.`,
      path: repoSkillsPath(repo.id, page),
    }),
    robots: NOINDEX,
  };
}

export default async function RepoSkillsPage(props: RepoSkillsPageProps) {
  const view = await loadRepoSkills(props);
  if (!view) {
    notFound();
  }

  const { repo, totalSkills, skills, page } = view;

  // The old name of a renamed repository leads to the page under its new one.
  const pageId = await repoPageId(repo);
  if (pageId !== repo.id) {
    permanentRedirect(repoSkillsPath(pageId));
  }

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <SiteHeader />

      <main className="mx-auto container flex-1 px-4 py-8 sm:px-6 sm:py-14">
        <Breadcrumbs
          items={[
            { name: "repos", path: "/repos" },
            { name: repo.id, path: repoPath(repo.id) },
            { name: "all skills", path: repoSkillsPath(repo.id) },
          ]}
        />

        <div className="mb-10 max-w-2xl">
          <h1 className="text-3xl font-semibold tracking-tight wrap-break-word text-foreground sm:text-5xl">
            All skills in {repo.id}
          </h1>
          <p className="mt-3 text-sm leading-6 text-muted-foreground sm:mt-4 sm:text-base sm:leading-7">
            {totalSkills.toLocaleString("en-US")} skills found in this
            repository.{" "}
            <IntentLink
              className="font-semibold text-foreground transition hover:text-primary"
              href={repoPath(repo.id)}
            >
              <span className="text-primary">←</span> Back to {repo.id}
            </IntentLink>
          </p>
        </div>

        <RepoSkillList skills={skills} />

        <PaginationNav
          buildHref={(value) => repoSkillsPath(repo.id, value)}
          currentPage={page}
          totalItems={totalSkills}
          totalPages={Math.ceil(totalSkills / REPO_SKILLS_PAGE_SIZE)}
        />
      </main>

      <SiteFooter />
    </div>
  );
}
