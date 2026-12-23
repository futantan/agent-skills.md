import { Breadcrumbs } from "@/components/breadcrumbs";
import { CarbonAdInCard } from "@/components/carbon-ad";
import { CodeBlockCommand } from "@/components/code-block-command";
import { JsonLd } from "@/components/json-ld";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { SkillFilesExplorer } from "@/components/skill-files-explorer";
import { client } from "@/lib/api/orpc";
import { getAuthorSlug } from "@/lib/author-utils";
import { NOINDEX, pageMetadata } from "@/lib/page-metadata";
import {
  buildInstallCommands,
  isRealCategory,
  isRealLicense,
  metaDescription,
  repoPath,
  skillGithubUrl,
  skillIndexing,
  skillMarkdownPath,
  skillPath,
  skillTitle,
} from "@/lib/skill-seo";
import { skillJsonLd } from "@/lib/structured-data";
import { GitFork, Github, Star } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";

export const revalidate = 86400;

type SkillDetailPageProps = {
  params: Promise<{ id: string | string[] }>;
};

const fetchSkill = cache((id: string) => client.skills.find({ id }));

const fetchSkillMarkdown = cache(async (skillId: string) => {
  const skill = await fetchSkill(skillId);
  if (!skill?.body || !skill.bodyPath) {
    return null;
  }
  const { frontmatter, content } = parseFrontmatter(
    skill.body.replaceAll("\r\n", "\n")
  );
  return {
    path: skill.bodyPath,
    content,
    frontmatter,
  };
});

type SkillFrontmatter = {
  name?: string;
  description?: string;
  license?: string;
};

function parseFrontmatter(value: string): {
  frontmatter: SkillFrontmatter;
  content: string;
} {
  const frontmatterPattern = /^---\s*\n([\s\S]*?)\n---\s*\n?/;
  const match = value.match(frontmatterPattern);

  if (!match) {
    return { frontmatter: {}, content: value };
  }

  const yamlContent = match[1];
  const content = value.replace(frontmatterPattern, "");
  const frontmatter: SkillFrontmatter = {};

  for (const line of yamlContent.split("\n")) {
    const colonIndex = line.indexOf(":");
    if (colonIndex === -1) continue;

    const key = line.slice(0, colonIndex).trim();
    const val = line
      .slice(colonIndex + 1)
      .trim()
      .replace(/^(["'])(.*)\1$/, "$2");

    if (key === "name") frontmatter.name = val;
    else if (key === "description") frontmatter.description = val;
  }

  return { frontmatter, content };
}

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
    notFound();
  }

  const [markdownPreview, relatedSkills] = await Promise.all([
    fetchSkillMarkdown(normalizedId),
    client.skills.related({
      id: skill.id,
      repoId: skill.repoId,
      tags: skill.tags,
    }),
  ]);
  const repoLabel = repoLabelOf(skill);
  const repoStars = skill.repoStars ?? 0;
  const repoForks = skill.repoForks ?? 0;
  const showRepoStats = repoStars > 0;
  const installCommands = buildInstallCommands(repoLabel, skill.name);
  const githubUrl = skillGithubUrl(skill.repoId, skill.bodyPath);
  const authorSlug = getAuthorSlug({
    name: skill.authorName,
    url: skill.authorUrl,
    avatarUrl: skill.authorAvatarUrl,
  });

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <SiteHeader />

      <main className="mx-auto container flex-1 px-4 py-8 sm:px-6 sm:py-14">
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
        <div className="relative overflow-hidden rounded-2xl border border-border/40 bg-card/60 p-5 sm:p-10 shadow-xl shadow-primary/5">
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(100%_100%_at_0%_0%,rgba(56,189,248,0.12),transparent_55%)]" />
          <div className="relative grid gap-6 sm:gap-8 lg:grid-cols-[1.3fr_0.7fr]">
            <div>
              <h1 className="text-3xl font-semibold tracking-tight text-foreground sm:text-5xl">
                {skill.name}
              </h1>
              <p className="mt-3 max-w-2xl text-sm leading-6 text-muted-foreground sm:mt-4 sm:text-base sm:leading-7">
                {skill.description}
              </p>

              {skill.tags.length > 0 ? (
                <div className="mt-4 flex flex-wrap gap-2 sm:mt-6">
                  {skill.tags.map((tag) => (
                    <Link
                      key={tag}
                      className="inline-flex items-center rounded-full border border-border/60 bg-muted/40 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-[0.2em] text-muted-foreground transition hover:text-primary sm:px-3 sm:py-1 sm:text-xs"
                      href={`/tags/${encodeURIComponent(tag)}`}
                    >
                      {tag}
                    </Link>
                  ))}
                </div>
              ) : null}

              <div className="mt-6 flex flex-wrap items-center gap-2 sm:mt-8 sm:gap-3">
                {isRealCategory(skill.category) ? (
                  <span className="inline-flex items-center rounded-full border border-border/60 bg-muted/40 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-[0.2em] text-muted-foreground sm:px-3 sm:py-1 sm:text-xs sm:tracking-widest">
                    {skill.category}
                  </span>
                ) : null}
                <span className="inline-flex items-center rounded-full border border-border/60 bg-muted/40 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-[0.2em] text-muted-foreground sm:px-3 sm:py-1 sm:text-xs sm:tracking-widest">
                  ID: {skill.id}
                </span>
              </div>
            </div>

            <div className="grid gap-4 sm:gap-6">
              <div className="rounded-2xl border border-border/40 bg-muted/20 p-4 sm:p-6">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-muted-foreground sm:text-xs sm:tracking-[0.25em]">
                      Author
                    </p>
                    {skill.authorName ? (
                      <>
                        <div className="mt-3 flex items-center gap-3 text-foreground">
                          <div className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-full border border-border/60 bg-background/60 text-xs font-semibold text-foreground">
                            {skill.authorAvatarUrl ? (
                              <img
                                alt={skill.authorName}
                                className="h-full w-full object-cover"
                                src={skill.authorAvatarUrl}
                              />
                            ) : (
                              skill.authorName.slice(0, 2).toUpperCase()
                            )}
                          </div>
                          {authorSlug ? (
                            <Link
                              className="text-lg font-semibold transition-colors hover:text-primary"
                              href={`/authors/${authorSlug}`}
                            >
                              {skill.authorName}
                            </Link>
                          ) : (
                            <span className="text-lg font-semibold">
                              {skill.authorName}
                            </span>
                          )}
                        </div>
                        <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                          {skill.authorUrl ? (
                            <a
                              className="inline-flex max-w-[240px] items-center truncate rounded-full border border-border/50 bg-background/60 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.18em] transition-colors hover:text-primary"
                              href={skill.authorUrl}
                              rel="noopener noreferrer"
                              target="_blank"
                            >
                              {skill.authorUrl}
                            </a>
                          ) : null}
                          {authorSlug ? (
                            <Link
                              className="inline-flex items-center rounded-full border border-border/50 bg-background/60 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-foreground/80 transition-colors hover:text-primary"
                              href={`/authors/${authorSlug}`}
                            >
                              View all skills
                            </Link>
                          ) : null}
                        </div>
                      </>
                    ) : (
                      <p className="mt-3 text-sm text-muted-foreground sm:mt-4">
                        No author information provided.
                      </p>
                    )}
                  </div>
                </div>
              </div>

              <div className="rounded-2xl border border-border/40 bg-muted/20 p-4 sm:p-6">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-muted-foreground sm:text-xs sm:tracking-[0.25em]">
                      Repository
                    </p>
                    <div className="mt-3 flex items-center gap-3 text-foreground">
                      <div className="flex h-9 w-9 items-center justify-center rounded-full border border-[#1f2328] bg-[#24292f] shadow-sm shadow-black/30">
                        <Github className="h-4 w-4 text-white" />
                      </div>

                      {skill.repoUrl ? (
                        <a
                          className="text-lg font-semibold transition-colors hover:text-primary"
                          href={skill.repoUrl}
                          rel="noopener noreferrer"
                          target="_blank"
                        >
                          {repoLabel}
                        </a>
                      ) : (
                        <span className="text-lg font-semibold">
                          {repoLabel}
                        </span>
                      )}
                    </div>
                    <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                      {skill.repoOwnerName ? (
                        <span className="rounded-full border border-border/50 bg-background/60 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-foreground/80">
                          {skill.repoOwnerName}
                        </span>
                      ) : null}
                      {isRealLicense(skill.repoLicense) ? (
                        <span className="rounded-full border border-border/50 bg-background/60 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.18em]">
                          License: {skill.repoLicense}
                        </span>
                      ) : null}
                      <Link
                        className="inline-flex items-center rounded-full border border-border/50 bg-background/60 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-foreground/80 transition-colors hover:text-primary"
                        href={repoPath(skill.repoId)}
                      >
                        View all skills
                      </Link>
                    </div>
                  </div>
                  {showRepoStats ? (
                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                      <span className="inline-flex items-center gap-1 rounded-full border border-border/50 bg-background/60 px-2.5 py-1">
                        <Star className="h-3.5 w-3.5" />
                        {repoStars.toLocaleString()}
                      </span>
                      {repoForks > 0 ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-border/50 bg-background/60 px-2.5 py-1">
                          <GitFork className="h-3.5 w-3.5" />
                          {repoForks.toLocaleString()}
                        </span>
                      ) : null}
                    </div>
                  ) : null}
                </div>
              </div>

              <div className="rounded-2xl border border-border/40 bg-muted/20 p-4 sm:p-6">
                <CarbonAdInCard />
              </div>
            </div>
          </div>
        </div>

        <section className="py-6 flex flex-col gap-4">
          <h3 className="text-lg font-semibold text-foreground">
            Install this agent skill to your local
          </h3>
          <CodeBlockCommand
            __bun__={installCommands.bun}
            __npm__={installCommands.npm}
            __pnpm__={installCommands.pnpm}
            __yarn__={installCommands.yarn}
          />
        </section>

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
          initialFrontmatter={markdownPreview?.frontmatter ?? null}
        />

        {relatedSkills.length > 0 ? (
          <section className="py-6">
            <h2 className="text-lg font-semibold text-foreground">
              More agent skills
            </h2>
            <ul className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {relatedSkills.map((related) => (
                <li key={related.id}>
                  <Link
                    className="group block h-full rounded-2xl border border-border/40 bg-card/50 p-4 transition hover:border-border hover:bg-card"
                    href={skillPath(related.id)}
                  >
                    <span className="block font-semibold text-foreground transition-colors group-hover:text-primary">
                      {related.name}
                    </span>
                    <span className="mt-1 line-clamp-2 block text-sm text-muted-foreground">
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
