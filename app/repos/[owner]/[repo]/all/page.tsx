import { IntentLink } from "@/components/intent-link";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { PageTitle, RepoId } from "@/components/page-intro";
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

      <main className="mx-auto container flex-1 px-4 py-6 sm:px-6 sm:py-8">
        <Breadcrumbs
          items={[
            { name: "repos", path: "/repos" },
            { name: repo.id, path: repoPath(repo.id) },
            { name: "all skills", path: repoSkillsPath(repo.id) },
          ]}
        />

        <div className="mb-10">
          <PageTitle>
            All skills in <RepoId id={repo.id} />
          </PageTitle>
          <p className="mt-4 text-base leading-7 text-foreground/80">
            {totalSkills.toLocaleString("en-US")} skills found in this
            repository.{" "}
            <IntentLink
              className="font-semibold text-foreground underline decoration-brand/50 underline-offset-4 transition-colors hover:text-brand"
              href={repoPath(repo.id)}
            >
              Back to {repo.id}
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
