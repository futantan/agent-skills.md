import { IntentLink } from "@/components/intent-link";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { CodeBlockCommand } from "@/components/code-block-command";
import { JsonLd } from "@/components/json-ld";
import { PageTitle, RepoId } from "@/components/page-intro";
import { RepoBadgeSnippet } from "@/components/repo-badge-snippet";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { authorPath, avatarAtSize } from "@/lib/author-showcase";
import { fetchRepoPage, repoPageId } from "@/lib/browse-queries";
import { NOINDEX, pageMetadata } from "@/lib/page-metadata";
import {
  buildInstallCommands,
  isRealLicense,
  REPO_MIN_INDEXABLE_SKILLS,
  repoPath,
  skillPath,
} from "@/lib/skill-seo";
import { itemListJsonLd } from "@/lib/structured-data";
import { GitFork, Github, Scale, Star } from "lucide-react";
import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { RepoSkillList, repoSkillsPath } from "./repo-skill-list";

export const revalidate = 300;

const FACT = "inline-flex items-center gap-1.5";
const FACT_LINK =
  "underline decoration-line underline-offset-4 transition-colors hover:text-brand hover:decoration-brand/50";

// The skills the directory listed that the repository no longer holds.
const removedSkillsNote = (count: number) =>
  count === 1
    ? "1 skill listed here before has been removed from the repository."
    : `${count.toLocaleString("en-US")} skills listed here before have been removed from the repository.`;

type RepoPageProps = {
  params: Promise<{ owner: string; repo: string }>;
};

async function loadRepo({ params }: RepoPageProps) {
  const { owner, repo } = await params;
  const repoId = decodeURIComponent(`${owner}/${repo}`);
  const page = await fetchRepoPage(repoId);
  // A repository whose skills were all removed keeps its page, to say so.
  if (!page || page.skills.length + page.removedSkills === 0) {
    return null;
  }

  // A repo with indexable skills lists only those, like the skills hub. The
  // rest are one click away, on the page that lists every skill.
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
      description:
        listed.length > 0
          ? `${listed.length} agent ${listed.length === 1 ? "skill" : "skills"} from ${repo.id} on GitHub. Read each SKILL.md in full and install with npx skills add ${repo.id}.`
          : `The agent skills this directory listed from ${repo.id} have been removed from the repository on GitHub.`,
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

  const { repo, authorSlug, listed, totalSkills, removedSkills } = page;

  // The old name of a renamed repository leads to the page under its new one.
  const pageId = await repoPageId(repo);
  if (pageId !== repo.id) {
    permanentRedirect(repoPath(pageId));
  }

  const installCommands = buildInstallCommands(repo.id);
  const unlisted = totalSkills - listed.length;

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <SiteHeader />

      <main className="mx-auto container flex-1 px-4 py-6 sm:px-6 sm:py-8">
        <Breadcrumbs
          items={[
            { name: "repos", path: "/repos" },
            { name: repo.id, path: repoPath(repo.id) },
          ]}
        />
        {listed.length > 0 ? (
          <JsonLd
            data={itemListJsonLd(
              listed.map(({ id, name }) => ({ name, path: skillPath(id) }))
            )}
          />
        ) : null}

        <header>
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
            {repo.ownerAvatarUrl ? (
              <img
                alt=""
                className="size-16 shrink-0 rounded-full border border-line bg-card object-cover"
                height={64}
                src={avatarAtSize(repo.ownerAvatarUrl, 128) ?? undefined}
                width={64}
              />
            ) : null}
            <PageTitle>
              <RepoId id={repo.id} />
            </PageTitle>
          </div>
          <p className="mt-5 max-w-[68ch] text-base leading-7 text-foreground/80 sm:text-[17px]">
            {listed.length > 0 ? (
              <>
                {listed.length} agent {listed.length === 1 ? "skill" : "skills"}
                {repo.ownerName ? ` from ${repo.ownerName}` : ""}, each with its
                full SKILL.md and an install command.
              </>
            ) : (
              <>
                {removedSkillsNote(removedSkills)} Nothing here can be installed
                from it any more.
              </>
            )}
          </p>
          <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-foreground/80 tabular-nums">
            <span className={FACT}>
              <Star aria-hidden="true" className="size-4 text-brand" />
              {repo.stars.toLocaleString("en-US")} stars
            </span>
            {repo.forks > 0 ? (
              <span className={FACT}>
                <GitFork aria-hidden="true" className="size-4 text-brand" />
                {repo.forks.toLocaleString("en-US")} forks
              </span>
            ) : null}
            {isRealLicense(repo.license) ? (
              <span className={FACT}>
                <Scale aria-hidden="true" className="size-4 text-brand" />
                {repo.license}
              </span>
            ) : null}
            <a
              className={`${FACT} ${FACT_LINK}`}
              href={repo.url}
              rel="noopener noreferrer"
              target="_blank"
            >
              <Github aria-hidden="true" className="size-4 text-brand" />
              View on GitHub
            </a>
            {authorSlug ? (
              <IntentLink className={FACT_LINK} href={authorPath(authorSlug)}>
                All skills by {authorSlug}
              </IntentLink>
            ) : null}
          </div>
        </header>

        {listed.length > 0 ? (
          <>
            <section className="mt-8 max-w-3xl">
              <h2 className="mb-3 font-display text-lg font-semibold tracking-tight wrap-anywhere text-foreground">
                Install skills from {repo.id}
              </h2>
              <CodeBlockCommand
                __bun__={installCommands.bun}
                __npm__={installCommands.npm}
                __pnpm__={installCommands.pnpm}
                __yarn__={installCommands.yarn}
              />
            </section>

            <section className="pt-14">
              <h2 className="font-display text-2xl font-semibold tracking-tight text-foreground">
                Skills in this repository
              </h2>
              <div className="mt-5">
                <RepoSkillList skills={listed} />
              </div>
              {unlisted > 0 ? (
                <p className="mt-6 text-sm text-muted-foreground">
                  {unlisted.toLocaleString("en-US")} more skills from this
                  repository are not shown here.{" "}
                  <IntentLink
                    className="font-semibold text-foreground underline decoration-brand/50 underline-offset-4 transition-colors hover:text-brand"
                    href={repoSkillsPath(repo.id)}
                  >
                    Show all {totalSkills.toLocaleString("en-US")} skills
                  </IntentLink>
                </p>
              ) : null}
              {removedSkills > 0 ? (
                <p className="mt-6 text-sm text-muted-foreground">
                  {removedSkillsNote(removedSkills)}
                </p>
              ) : null}
            </section>

            <RepoBadgeSnippet repoId={repo.id} />
          </>
        ) : null}
      </main>

      <SiteFooter />
    </div>
  );
}
