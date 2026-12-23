import { Breadcrumbs } from "@/components/breadcrumbs";
import { CodeBlockCommand } from "@/components/code-block-command";
import { JsonLd } from "@/components/json-ld";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { fetchIndexableRepos, fetchRepoPage } from "@/lib/browse-queries";
import { NOINDEX, pageMetadata } from "@/lib/page-metadata";
import {
  buildInstallCommands,
  currentRepoId,
  isRealLicense,
  REPO_MIN_INDEXABLE_SKILLS,
  repoPath,
  skillPath,
  summarize,
} from "@/lib/skill-seo";
import { itemListJsonLd } from "@/lib/structured-data";
import { GitFork, Github, Star } from "lucide-react";
import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";

export const revalidate = 300;

type RepoPageProps = {
  params: Promise<{ owner: string; repo: string }>;
};

const DESCRIPTION_PREVIEW_LENGTH = 140;

async function loadRepo({ params }: RepoPageProps) {
  const { owner, repo } = await params;
  const repoId = decodeURIComponent(`${owner}/${repo}`);
  const page = await fetchRepoPage(repoId);
  if (!page || page.skills.length === 0) {
    return null;
  }

  // A repo with indexable skills lists only those, like the skills hub.
  const indexable = page.skills.filter((skill) => skill.indexable);
  return {
    ...page,
    listed: indexable.length > 0 ? indexable : page.skills,
    isIndexable: indexable.length >= REPO_MIN_INDEXABLE_SKILLS,
  };
}

export async function generateMetadata(
  props: RepoPageProps
): Promise<Metadata> {
  const page = await loadRepo(props);
  if (!page) {
    return { title: "Repository not found", robots: NOINDEX };
  }

  const { repo, listed, isIndexable } = page;
  const path = repoPath(repo.id);
  return {
    ...pageMetadata({
      title: `${repo.id} agent skills`,
      description: `${listed.length} agent skills from ${repo.id} on GitHub. Read each SKILL.md in full and install with npx skills add ${repo.id}.`,
      path,
    }),
    ...(isIndexable
      ? { alternates: { canonical: path } }
      : { robots: NOINDEX }),
  };
}

export default async function RepoPage(props: RepoPageProps) {
  const page = await loadRepo(props);
  if (!page) {
    notFound();
  }

  const { repo, listed, totalSkills } = page;

  // A renamed repository is listed under its current GitHub name once its
  // skills have moved there; the old name then leads to that page.
  const currentId = currentRepoId(repo.url);
  if (currentId !== repo.id) {
    const repos = await fetchIndexableRepos();
    if (repos.some(({ id }) => id === currentId)) {
      permanentRedirect(repoPath(currentId));
    }
  }

  const installCommands = buildInstallCommands(repo.id);
  const unlisted = totalSkills - listed.length;

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <SiteHeader />

      <main className="mx-auto container flex-1 px-4 py-8 sm:px-6 sm:py-14">
        <Breadcrumbs
          items={[
            { name: "repos", path: "/repos" },
            { name: repo.id, path: repoPath(repo.id) },
          ]}
        />
        <JsonLd
          data={itemListJsonLd(
            listed.map(({ id, name }) => ({ name, path: skillPath(id) }))
          )}
        />

        <div className="relative overflow-hidden rounded-2xl border border-border/40 bg-card/60 p-5 shadow-xl shadow-primary/5 sm:p-10">
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(100%_100%_at_0%_0%,rgba(56,189,248,0.12),transparent_55%)]" />
          <div className="relative flex flex-wrap items-start justify-between gap-6">
            <div className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-muted-foreground sm:text-xs sm:tracking-[0.25em]">
                Agent skills repository
              </p>
              <h1 className="mt-3 text-3xl font-semibold tracking-tight wrap-break-word text-foreground sm:text-5xl">
                {repo.id}
              </h1>
              <p className="mt-3 max-w-2xl text-sm leading-6 text-muted-foreground sm:mt-4 sm:text-base sm:leading-7">
                {listed.length} agent skills
                {repo.ownerName ? ` from ${repo.ownerName}` : ""}, each with its
                full SKILL.md and an install command.
              </p>

              <div className="mt-5 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                <span className="inline-flex items-center gap-1 rounded-full border border-border/50 bg-background/60 px-2.5 py-1">
                  <Star className="h-3.5 w-3.5" />
                  {repo.stars.toLocaleString("en-US")}
                </span>
                {repo.forks > 0 ? (
                  <span className="inline-flex items-center gap-1 rounded-full border border-border/50 bg-background/60 px-2.5 py-1">
                    <GitFork className="h-3.5 w-3.5" />
                    {repo.forks.toLocaleString("en-US")}
                  </span>
                ) : null}
                {isRealLicense(repo.license) ? (
                  <span className="rounded-full border border-border/50 bg-background/60 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.18em]">
                    License: {repo.license}
                  </span>
                ) : null}
              </div>
            </div>

            <a
              className="inline-flex shrink-0 items-center gap-3 rounded-full border border-border/40 bg-background/60 px-4 py-2 text-sm font-semibold text-foreground shadow-sm shadow-primary/10 transition hover:border-primary/50 hover:bg-background"
              href={repo.url}
              rel="noopener noreferrer"
              target="_blank"
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-full border border-[#1f2328] bg-[#24292f]">
                <Github className="h-4 w-4 text-white" />
              </span>
              View on GitHub
            </a>
          </div>
        </div>

        <section className="flex flex-col gap-4 py-6">
          <h2 className="text-lg font-semibold text-foreground">
            Install skills from {repo.id}
          </h2>
          <CodeBlockCommand
            __bun__={installCommands.bun}
            __npm__={installCommands.npm}
            __pnpm__={installCommands.pnpm}
            __yarn__={installCommands.yarn}
          />
        </section>

        <section className="py-6">
          <h2 className="text-lg font-semibold text-foreground">
            Skills in this repository
          </h2>
          <ul className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {listed.map((skill) => (
              <li key={skill.id}>
                <a
                  className="group block h-full rounded-2xl border border-border/40 bg-card/50 p-4 transition hover:border-border hover:bg-card"
                  href={skillPath(skill.id)}
                >
                  <span className="block font-semibold text-foreground group-hover:text-primary">
                    {skill.name}
                  </span>
                  <span className="mt-1 block text-sm text-muted-foreground">
                    {summarize(skill.description, DESCRIPTION_PREVIEW_LENGTH)}
                  </span>
                </a>
              </li>
            ))}
          </ul>
          {unlisted > 0 ? (
            <p className="mt-6 text-sm text-muted-foreground">
              {unlisted.toLocaleString("en-US")} more skills from this
              repository are on{" "}
              <a
                className="font-semibold text-foreground transition hover:text-primary"
                href={repo.url}
                rel="noopener noreferrer"
                target="_blank"
              >
                GitHub
              </a>
              .
            </p>
          ) : null}
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
