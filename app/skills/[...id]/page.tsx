import { Breadcrumbs } from "@/components/breadcrumbs";
import { CarbonAdInCard } from "@/components/carbon-ad";
import { CodeBlockCommand } from "@/components/code-block-command";
import { JsonLd } from "@/components/json-ld";
import { SkillFactsSection } from "@/components/skill-facts";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { SkillFilesExplorer } from "@/components/skill-files-explorer";
import { client } from "@/lib/api/orpc";
import {
  fetchIndexableRepos,
  fetchRepoPage,
  repoPageId,
} from "@/lib/browse-queries";
import { getAuthorSlug } from "@/lib/author-utils";
import { NOINDEX, pageMetadata } from "@/lib/page-metadata";
import { skillChecklist, skillFacts } from "@/lib/skill-facts";
import { fetchBodyFetchedAt } from "@/lib/skill-facts-queries";
import { findSkillNameSlug } from "@/lib/skill-name-queries";
import { skillNamePath } from "@/lib/skill-names";
import {
  buildInstallCommands,
  COPY_REPOS_SHOWN,
  currentRepoId,
  isRealCategory,
  isRealLicense,
  metaDescription,
  repoIdOfSkill,
  repoPath,
  skillGithubUrl,
  skillIndexing,
  skillMarkdownPath,
  renamedSkillId,
  skillPath,
  skillTitle,
} from "@/lib/skill-seo";
import { stripFrontmatter } from "@/lib/skill-selection";
import { skillJsonLd } from "@/lib/structured-data";
import { Copy, GitFork, Github, Star } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { cache } from "react";

export const revalidate = 86400;

const FACT_PILL =
  "inline-flex items-center gap-1 rounded-full border border-border/50 bg-background/60 px-2.5 py-1 text-xs text-muted-foreground";
const SIDE_CARD = "rounded-2xl border border-border/40 bg-muted/20 p-4 sm:p-5";
const SIDE_LABEL =
  "text-[11px] font-semibold uppercase tracking-[0.22em] wrap-break-word text-muted-foreground";
const SIDE_LINK =
  "text-foreground/80 underline decoration-border underline-offset-4 transition-colors hover:text-primary hover:decoration-primary/50";

type SkillDetailPageProps = {
  params: Promise<{ id: string | string[] }>;
};

const fetchSkill = cache((id: string) => client.skills.find({ id }));

const fetchSkillMarkdown = cache(async (skillId: string) => {
  const skill = await fetchSkill(skillId);
  if (!skill?.body || !skill.bodyPath) {
    return null;
  }
  return {
    path: skill.bodyPath,
    content: stripFrontmatter(skill.body.replaceAll("\r\n", "\n")),
  };
});

function repoLabelOf(skill: {
  repoId: string;
  repoOwner: string | null;
  repoName: string | null;
}) {
  return skill.repoOwner && skill.repoName
    ? `${skill.repoOwner}/${skill.repoName}`
    : skill.repoId;
}

export async function generateMetadata({
  params,
}: SkillDetailPageProps): Promise<Metadata> {
  const { id } = await params;
  const rawId = Array.isArray(id) ? id.join("/") : id;
  const decodedId = decodeURIComponent(rawId);
  const normalizedId = decodedId.replace(/^\/?skills\//, "");
  const skill = await fetchSkill(normalizedId);
  if (!skill) {
    return { title: "Skill not found", robots: NOINDEX };
  }

  const indexing = skillIndexing({
    id: skill.id,
    indexable: skill.indexable,
    primaryId: skill.primaryId,
  });
  return {
    ...pageMetadata({
      title: skillTitle(skill.name, repoLabelOf(skill)),
      description: metaDescription(skill.description),
      path: skillPath(skill.id),
      type: "article",
    }),
    ...indexing,
    alternates: {
      ...indexing.alternates,
      types: { "text/markdown": skillMarkdownPath(skill.id) },
    },
  };
}

export default async function SkillDetailPage({
  params,
}: SkillDetailPageProps) {
  const { id } = await params;
  const rawId = Array.isArray(id) ? id.join("/") : id;
  const decodedId = decodeURIComponent(rawId);
  // decodedId is /skills/anthropics/skills/algorithmic-art
  // but the id in db is anthropics/skills/algorithmic-art
  const normalizedId = decodedId.replace(/^\/?skills\//, "");
  const skill = await fetchSkill(normalizedId);

  if (!skill) {
    // A skill deleted upstream, or moved inside its repository: the old
    // address leads to the repository's page, which lists what is there now.
    const repoId = repoIdOfSkill(normalizedId);
    const repoPage = repoId ? await fetchRepoPage(repoId) : null;
    if (repoPage && repoPage.skills.length > 0) {
      permanentRedirect(repoPath(await repoPageId(repoPage.repo)));
    }
    notFound();
  }

  const renamedId = renamedSkillId(skill);
  if (renamedId) {
    permanentRedirect(skillPath(renamedId));
  }

  const [markdownPreview, relatedSkills, copyRepos, bodyFetchedAt] =
    await Promise.all([
      fetchSkillMarkdown(normalizedId),
      client.skills.related({
        id: skill.id,
        repoId: skill.repoId,
        tags: skill.tags,
      }),
      client.skills.copyRepos({ id: skill.id, repoUrl: skill.repoUrl }),
      skill.body ? fetchBodyFetchedAt(skill.id) : null,
    ]);
  const factsInput = {
    name: skill.name,
    description: skill.description,
    body: skill.body,
    bodyPath: skill.bodyPath,
    repoLicense: skill.repoLicense,
  };
  const facts = skillFacts(factsInput);
  const checklist = skillChecklist(factsInput, facts);
  // A copy's repository links to its page here when it has one, otherwise to
  // GitHub.
  const repoPageIds =
    copyRepos.length > 0
      ? new Set((await fetchIndexableRepos()).map(({ id }) => id))
      : new Set<string>();
  // The page that compares every repository and version of this name.
  const nameSlug = await findSkillNameSlug(skill.name);
  const copyReposLabel = `Also in ${copyRepos.length.toLocaleString("en-US")} ${
    copyRepos.length === 1 ? "repository" : "repositories"
  }`;
  const repoLabel = repoLabelOf(skill);
  const repoStars = skill.repoStars ?? 0;
  const repoForks = skill.repoForks ?? 0;
  const installCommands = buildInstallCommands(repoLabel, skill.name);
  const githubUrl = skillGithubUrl(skill.repoId, skill.bodyPath);
  const authorSlug = getAuthorSlug({
    name: skill.authorName,
    url: skill.authorUrl,
    avatarUrl: skill.authorAvatarUrl,
  });
  // A skill id is its repo id and its name.
  const { sameRepo: sameRepoSkills, otherRepos: otherSkills } = relatedSkills;

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <SiteHeader />

      <main className="mx-auto container flex-1 px-4 py-8 sm:px-6 sm:py-12">
        <JsonLd
          data={skillJsonLd({
            id: skill.id,
            name: skill.name,
            description: skill.description,
            tags: skill.tags,
            githubUrl,
            license: skill.repoLicense,
          })}
        />
        <Breadcrumbs
          items={[
            { name: "skills", path: "/skills" },
            { name: skill.repoId, path: repoPath(skill.repoId) },
            { name: skill.name, path: skillPath(skill.id) },
          ]}
        />

        <header className="relative overflow-hidden rounded-2xl border border-border/40 bg-card/60 p-5 shadow-xl shadow-primary/5 sm:p-8">
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(100%_100%_at_0%_0%,rgba(56,189,248,0.12),transparent_55%)]" />
          <div className="relative">
            <h1 className="text-3xl font-semibold tracking-tight wrap-break-word text-foreground sm:text-5xl">
              {skill.name}
            </h1>
            <p className="mt-2 font-mono text-xs wrap-break-word text-muted-foreground sm:text-sm">
              <Link
                className="text-foreground underline-offset-4 transition-colors hover:text-primary hover:underline"
                href={repoPath(skill.repoId)}
              >
                {skill.repoId}
              </Link>
              {skill.bodyPath ? ` · ${skill.bodyPath}` : null}
            </p>
            <p className="mt-4 max-w-3xl text-sm leading-6 text-muted-foreground sm:text-base sm:leading-7">
              {skill.description}
            </p>

            <div className="mt-5 flex flex-wrap items-center gap-2">
              {repoStars > 0 ? (
                <span className={FACT_PILL}>
                  <Star className="h-3.5 w-3.5" />
                  {repoStars.toLocaleString("en-US")}
                </span>
              ) : null}
              {repoForks > 0 ? (
                <span className={FACT_PILL}>
                  <GitFork className="h-3.5 w-3.5" />
                  {repoForks.toLocaleString("en-US")}
                </span>
              ) : null}
              {copyRepos.length > 0 ? (
                <a
                  className={`${FACT_PILL} transition-colors hover:text-primary`}
                  href="#also-in"
                >
                  <Copy className="h-3.5 w-3.5" />
                  {copyReposLabel}
                </a>
              ) : null}
              {isRealLicense(skill.repoLicense) ? (
                <span className={FACT_PILL}>{skill.repoLicense}</span>
              ) : null}
              {isRealCategory(skill.category) ? (
                <span className={FACT_PILL}>{skill.category}</span>
              ) : null}
              {skill.tags.map((tag) => (
                <Link
                  key={tag}
                  className={`${FACT_PILL} transition-colors hover:text-primary`}
                  href={`/tags/${encodeURIComponent(tag)}`}
                >
                  #{tag}
                </Link>
              ))}
            </div>
          </div>
        </header>

        {/* One column below lg: both wrappers dissolve so the ad can sit right
            after the install command instead of after the whole SKILL.md. */}
        <div className="mt-8 flex flex-col gap-8 lg:grid lg:grid-cols-[minmax(0,1fr)_20rem] lg:gap-10">
          <div className="contents lg:block lg:min-w-0">
            <section className="flex flex-col gap-4 max-lg:order-1">
              <h2 className="text-lg font-semibold text-foreground">
                Install {skill.name}
              </h2>
              <CodeBlockCommand
                __bun__={installCommands.bun}
                __npm__={installCommands.npm}
                __pnpm__={installCommands.pnpm}
                __yarn__={installCommands.yarn}
              />
            </section>

            {/* Before the files below lg too, and after the ad: order-3 keeps
                the order of the markup. */}
            <SkillFactsSection
              bodyFetchedAt={bodyFetchedAt}
              checklist={checklist}
              className="min-w-0 max-lg:order-3 lg:mt-10"
              copyRepoCount={copyRepos.length}
              createdAt={skill.createdAt}
              description={skill.description}
              facts={facts}
              repoLicense={skill.repoLicense}
              skillName={skill.name}
              updatedAt={skill.updatedAt}
            />

            <div className="min-w-0 max-lg:order-3">
              <SkillFilesExplorer
                skillId={skill.id}
                skillName={skill.name}
                githubUrl={githubUrl}
                initialPreview={
                  markdownPreview
                    ? {
                        kind: "text",
                        path: markdownPreview.path,
                        size: markdownPreview.content.length,
                        content: markdownPreview.content,
                      }
                    : null
                }
                initialSelectedPath={markdownPreview?.path ?? null}
              />
            </div>
          </div>

          <aside className="contents lg:flex lg:flex-col lg:gap-4">
            <div className={`${SIDE_CARD} max-lg:order-3`}>
              <h2 className={SIDE_LABEL}>Repository</h2>
              <div className="mt-3 flex items-center gap-3">
                {skill.authorAvatarUrl ? (
                  <img
                    alt=""
                    className="h-9 w-9 shrink-0 rounded-full border border-border/60 object-cover"
                    height={36}
                    src={skill.authorAvatarUrl}
                    width={36}
                  />
                ) : (
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#1f2328] bg-[#24292f]">
                    <Github className="h-4 w-4 text-white" />
                  </span>
                )}
                <Link
                  className="min-w-0 font-semibold wrap-break-word text-foreground transition-colors hover:text-primary"
                  href={repoPath(skill.repoId)}
                >
                  {repoLabel}
                </Link>
              </div>
              <ul className="mt-4 space-y-2 text-sm">
                <li>
                  <Link className={SIDE_LINK} href={repoPath(skill.repoId)}>
                    All skills in this repository
                  </Link>
                </li>
                {authorSlug && skill.authorName ? (
                  <li>
                    <Link className={SIDE_LINK} href={`/authors/${authorSlug}`}>
                      More skills by {skill.authorName}
                    </Link>
                  </li>
                ) : null}
                <li>
                  <a
                    className={SIDE_LINK}
                    href={githubUrl}
                    rel="noopener noreferrer"
                    target="_blank"
                  >
                    View on GitHub
                  </a>
                </li>
                <li>
                  {/* A plain link: the Markdown version is not a page. */}
                  <a className={SIDE_LINK} href={skillMarkdownPath(skill.id)}>
                    Read as Markdown
                  </a>
                </li>
              </ul>
            </div>

            <div className={`${SIDE_CARD} max-lg:order-2`}>
              <CarbonAdInCard />
            </div>

            {copyRepos.length > 0 ? (
              <section
                className={`${SIDE_CARD} scroll-mt-24 max-lg:order-3`}
                id="also-in"
              >
                <h2 className={SIDE_LABEL}>{copyReposLabel}</h2>
                <p className="mt-2 text-sm text-muted-foreground">
                  Where else on GitHub a skill with this name and description is
                  published.
                </p>
                <ul className="mt-3 divide-y divide-border/40 text-sm">
                  {copyRepos.slice(0, COPY_REPOS_SHOWN).map((repo) => {
                    const repoId = currentRepoId(repo.url);
                    return (
                      <li
                        key={repo.url}
                        className="flex items-baseline justify-between gap-3 py-2"
                      >
                        {repoPageIds.has(repoId) ? (
                          <Link
                            className={`${SIDE_LINK} min-w-0 wrap-break-word`}
                            href={repoPath(repoId)}
                          >
                            {repoId}
                          </Link>
                        ) : (
                          <a
                            className={`${SIDE_LINK} min-w-0 wrap-break-word`}
                            href={repo.url}
                            rel="noopener noreferrer"
                            target="_blank"
                          >
                            {repoId}
                          </a>
                        )}
                        {repo.stars > 0 ? (
                          <span className="inline-flex shrink-0 items-center gap-1 font-mono text-xs text-muted-foreground">
                            <Star className="h-3 w-3" />
                            {repo.stars.toLocaleString("en-US")}
                          </span>
                        ) : null}
                      </li>
                    );
                  })}
                </ul>
                {copyRepos.length > COPY_REPOS_SHOWN ? (
                  <p className="mt-3 text-xs text-muted-foreground">
                    {`and ${(copyRepos.length - COPY_REPOS_SHOWN).toLocaleString("en-US")} more`}
                  </p>
                ) : null}
                {nameSlug ? (
                  <p className="mt-3 text-sm">
                    <Link className={SIDE_LINK} href={skillNamePath(nameSlug)}>
                      Every repository and version of {nameSlug}
                    </Link>
                  </p>
                ) : null}
              </section>
            ) : nameSlug ? (
              <section className={`${SIDE_CARD} max-lg:order-3`}>
                <h2 className={SIDE_LABEL}>Other versions</h2>
                <p className="mt-3 text-sm">
                  <Link className={SIDE_LINK} href={skillNamePath(nameSlug)}>
                    Every repository and version of {nameSlug}
                  </Link>
                </p>
              </section>
            ) : null}

            {sameRepoSkills.length > 0 ? (
              <section className={`${SIDE_CARD} max-lg:order-3`}>
                <h2 className={SIDE_LABEL}>More from {skill.repoId}</h2>
                <ul className="mt-3 divide-y divide-border/40">
                  {sameRepoSkills.map((related) => (
                    <li key={related.id}>
                      <Link
                        className="group block py-3"
                        href={skillPath(related.id)}
                      >
                        <span className="block font-semibold text-foreground transition-colors group-hover:text-primary">
                          {related.name}
                        </span>
                        <span className="mt-0.5 line-clamp-2 text-sm text-muted-foreground">
                          {related.description}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}
          </aside>
        </div>

        {otherSkills.length > 0 ? (
          <section className="mt-12">
            <h2 className="text-lg font-semibold text-foreground">
              More agent skills
            </h2>
            <ul className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {otherSkills.map((related) => (
                <li key={related.id}>
                  <Link
                    className="group block h-full rounded-2xl border border-border/40 bg-card/50 p-4 transition hover:border-border hover:bg-card"
                    href={skillPath(related.id)}
                  >
                    <span className="block font-semibold text-foreground transition-colors group-hover:text-primary">
                      {related.name}
                    </span>
                    <span className="mt-1 line-clamp-3 text-sm text-muted-foreground">
                      {related.description}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </main>

      <SiteFooter />
    </div>
  );
}
