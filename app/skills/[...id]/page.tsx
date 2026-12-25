import { IntentLink } from "@/components/intent-link";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { CarbonAdSlot } from "@/components/carbon-ad";
import { CodeBlockCommand } from "@/components/code-block-command";
import { JsonLd } from "@/components/json-ld";
import { SkillFactsSection } from "@/components/skill-facts";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { SkillFilesExplorer } from "@/components/skill-files-explorer";
import { client } from "@/lib/api/orpc";
import { authorPath } from "@/lib/author-showcase";
import {
  fetchAuthorPage,
  fetchIndexableRepos,
  fetchRepoPage,
  repoPageId,
} from "@/lib/browse-queries";
import { getAuthorSlug } from "@/lib/author-utils";
import { NOINDEX, pageMetadata } from "@/lib/page-metadata";
import { skillAnswer, skillChecklist, skillFacts } from "@/lib/skill-facts";
import {
  fetchBodyFetchedAt,
  findMovedSkillId,
} from "@/lib/skill-facts-queries";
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
  respelledSkillId,
  skillGithubUrl,
  skillIndexing,
  skillMarkdownPath,
  renamedSkillId,
  skillPath,
  skillTitle,
} from "@/lib/skill-seo";
import { stripFrontmatter } from "@/lib/skill-selection";
import { skillJsonLd } from "@/lib/structured-data";
import { Copy, GitFork, Github, Scale, Star } from "lucide-react";
import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { cache } from "react";

export const revalidate = 86400;

const FACT = "inline-flex items-center gap-1.5";
const FACT_LINK =
  "underline decoration-line underline-offset-4 transition-colors hover:text-brand hover:decoration-brand/50";
const SIDE_CARD = "border-t border-line pt-5";
const SIDE_LABEL =
  "font-display text-lg font-semibold tracking-tight wrap-break-word text-foreground";
const SIDE_LINK =
  "text-foreground/80 underline decoration-line underline-offset-4 transition-colors hover:text-brand hover:decoration-brand/50";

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
    // An address cut short names a repository or an owner, not a skill: their
    // own pages answer for it.
    const parts = normalizedId.split("/").filter(Boolean);
    if (parts.length === 2) {
      const cutRepoPage = await fetchRepoPage(parts.join("/"));
      if (
        cutRepoPage &&
        cutRepoPage.skills.length + cutRepoPage.removedSkills > 0
      ) {
        permanentRedirect(repoPath(await repoPageId(cutRepoPage.repo)));
      }
    }
    if (parts.length === 1) {
      const author = await fetchAuthorPage(parts[0]);
      if (author) {
        permanentRedirect(authorPath(author.slug));
      }
    }
    const repoId = repoIdOfSkill(normalizedId);
    const repoPage = repoId ? await fetchRepoPage(repoId) : null;
    if (repoId && repoPage && repoPage.skills.length > 0) {
      const currentRepoId = await repoPageId(repoPage.repo);
      // An address under a name the repository had before leads to the same
      // skill under its current name, when the skill is still there.
      const sameSkill =
        currentRepoId === repoId
          ? null
          : await fetchSkill(currentRepoId + normalizedId.slice(repoId.length));
      if (sameSkill) {
        permanentRedirect(skillPath(sameSkill.id));
      }
      // The address spells the name of one of the repository's skills another
      // way, as its folder does: the same skill.
      const respelledId = respelledSkillId(
        normalizedId.slice(repoId.length + 1),
        repoPage.skills
      );
      if (respelledId) {
        permanentRedirect(skillPath(respelledId));
      }
      // A skill deleted upstream, or moved inside its repository: the old
      // address leads to the page of the skill's name, which lists the
      // repositories that publish it, or else to its repository's page.
      const nameSlug = await findSkillNameSlug(
        normalizedId.slice(repoId.length + 1)
      );
      permanentRedirect(
        nameSlug ? skillNamePath(nameSlug) : repoPath(currentRepoId)
      );
    }
    notFound();
  }

  const renamedId = renamedSkillId(skill);
  if (renamedId) {
    permanentRedirect(skillPath(renamedId));
  }

  // A skill its owner moved to another repository: the old address leads to
  // the new one.
  const movedId = await findMovedSkillId(skill);
  if (movedId) {
    permanentRedirect(skillPath(movedId));
  }

  const [markdownPreview, relatedSkills, copyRepos, bodyFetchedAt] =
    await Promise.all([
      fetchSkillMarkdown(normalizedId),
      client.skills.related({
        id: skill.id,
        repoId: skill.repoId,
        name: skill.name,
        description: skill.description,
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
  // A skill removed from its repository keeps its page and the stored copy.
  // Its install command would fail and its folder on GitHub is gone, so the
  // page says so and links to the repository instead.
  const removedOn = skill.goneAt;
  const installCommands = buildInstallCommands(repoLabel, skill.name);
  const answer = skillAnswer({
    skill: factsInput,
    facts,
    repo: repoLabel,
    stars: repoStars,
    copyRepos: copyRepos.length,
    // Not for a second copy inside the same repository.
    primaryRepo:
      skill.primaryRepoUrl !== skill.repoUrl ? skill.primaryRepoId : null,
    installCommand: removedOn ? null : installCommands.npm,
  });
  const githubUrl = skillGithubUrl(
    skill.repoId,
    removedOn ? null : skill.bodyPath
  );
  const onThisPage = (
    <nav
      aria-label="On this page"
      className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm text-foreground/80"
    >
      <a className={FACT_LINK} href="#skill-facts-heading">
        {checklist
          ? `Skill facts and checklist, ${checklist.passed} of ${checklist.total}`
          : "Skill facts"}
      </a>
      <a className={FACT_LINK} href="#skill-files">
        {facts.body
          ? `Read the SKILL.md, about ${facts.body.readingMinutes.toLocaleString("en-US")} min`
          : "Skill files"}
      </a>
    </nav>
  );
  const authorSlug = getAuthorSlug({
    name: skill.authorName,
    url: skill.authorUrl,
    avatarUrl: skill.authorAvatarUrl,
  });
  // An author's page holds the skills still in their repositories and the
  // removed ones that stay indexable: only those link to it.
  const onAuthorPage = !removedOn || skill.indexable;
  // A skill id is its repo id and its name.
  const { sameRepo: sameRepoSkills, otherRepos: otherSkills } = relatedSkills;

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <SiteHeader />

      <main className="mx-auto container flex-1 px-4 py-6 sm:px-6 sm:py-8">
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

        {/* One column below lg: both wrappers dissolve so the ad can sit right
            after the install command instead of after the whole SKILL.md. */}
        <div className="flex flex-col gap-10 lg:grid lg:grid-cols-[minmax(0,1fr)_23.5rem]">
          <div className="contents lg:block lg:min-w-0">
            <div className="max-lg:order-1">
              <header>
                <h1 className="font-display text-[2.5rem] leading-none font-semibold tracking-[-0.035em] wrap-anywhere text-foreground sm:text-6xl">
                  {skill.name}
                </h1>
                <p className="mt-3 text-sm wrap-anywhere text-muted-foreground sm:text-[15px]">
                  <IntentLink
                    className="font-semibold text-foreground underline-offset-4 transition-colors hover:text-brand hover:underline"
                    href={repoPath(skill.repoId)}
                  >
                    {skill.repoId}
                  </IntentLink>
                  {skill.bodyPath ? ` · ${skill.bodyPath}` : null}
                </p>
                <p className="mt-5 max-w-[68ch] text-base leading-7 wrap-break-word text-foreground/80 sm:text-[17px]">
                  {skill.description}
                </p>

                <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-foreground/80 tabular-nums">
                  {repoStars > 0 ? (
                    <span className={FACT}>
                      <Star aria-hidden="true" className="size-4 text-brand" />
                      {repoStars.toLocaleString("en-US")} stars
                    </span>
                  ) : null}
                  {repoForks > 0 ? (
                    <span className={FACT}>
                      <GitFork
                        aria-hidden="true"
                        className="size-4 text-brand"
                      />
                      {repoForks.toLocaleString("en-US")} forks
                    </span>
                  ) : null}
                  {copyRepos.length > 0 ? (
                    <a className={`${FACT} ${FACT_LINK}`} href="#also-in">
                      <Copy aria-hidden="true" className="size-4 text-brand" />
                      {copyReposLabel}
                    </a>
                  ) : null}
                  {isRealLicense(skill.repoLicense) ? (
                    <span className={FACT}>
                      <Scale aria-hidden="true" className="size-4 text-brand" />
                      {skill.repoLicense}
                    </span>
                  ) : null}
                  {isRealCategory(skill.category) ? (
                    <span className={FACT}>{skill.category}</span>
                  ) : null}
                  {skill.tags.map((tag) => (
                    <IntentLink
                      key={tag}
                      className={FACT_LINK}
                      href={`/tags/${encodeURIComponent(tag)}`}
                    >
                      #{tag}
                    </IntentLink>
                  ))}
                </div>
              </header>

              {removedOn ? (
                <section
                  aria-labelledby="skill-removed-heading"
                  className="mt-8 border-l-2 border-brand pl-4"
                >
                  <h2
                    className="font-display text-lg font-semibold tracking-tight wrap-anywhere text-foreground"
                    id="skill-removed-heading"
                  >
                    No longer in {repoLabel}
                  </h2>
                  <p className="mt-2 max-w-[68ch] text-[15px] leading-7 wrap-anywhere text-foreground/80">
                    A check on{" "}
                    <time dateTime={removedOn.toISOString().slice(0, 10)}>
                      {removedOn.toLocaleDateString("en-US", {
                        year: "numeric",
                        month: "long",
                        day: "numeric",
                        timeZone: "UTC",
                      })}
                    </time>{" "}
                    found no SKILL.md for {skill.name} in the repository, so the
                    command that installed it now fails.
                    {skill.body
                      ? " The copy below is the one stored here before it was removed."
                      : null}
                  </p>
                  {onThisPage}
                </section>
              ) : (
                <section className="mt-8">
                  <h2 className="mb-3 font-display text-lg font-semibold tracking-tight wrap-anywhere text-foreground">
                    Install {skill.name}
                  </h2>
                  <CodeBlockCommand
                    __bun__={installCommands.bun}
                    __npm__={installCommands.npm}
                    __pnpm__={installCommands.pnpm}
                    __yarn__={installCommands.yarn}
                  />
                  {onThisPage}
                </section>
              )}
            </div>

            <SkillFactsSection
              answer={answer}
              bodyFetchedAt={bodyFetchedAt}
              checklist={checklist}
              className="min-w-0 max-lg:order-3 lg:mt-12"
              copyRepoCount={copyRepos.length}
              createdAt={skill.createdAt}
              description={skill.description}
              facts={facts}
              installCommand={removedOn ? null : installCommands.npm}
              repoLicense={skill.repoLicense}
              skillName={skill.name}
              updatedAt={skill.updatedAt}
            />

            <div className="min-w-0 max-lg:order-3 lg:mt-12">
              <SkillFilesExplorer
                skillId={skill.id}
                skillName={skill.name}
                githubUrl={githubUrl}
                removed={Boolean(removedOn)}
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

          <aside className="contents lg:flex lg:flex-col lg:gap-8">
            <CarbonAdSlot className="max-lg:order-2 max-sm:-mx-4 max-sm:w-auto" />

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
                <IntentLink
                  className="min-w-0 font-semibold wrap-break-word text-foreground transition-colors hover:text-brand"
                  href={repoPath(skill.repoId)}
                >
                  {repoLabel}
                </IntentLink>
              </div>
              <ul className="mt-4 space-y-2 text-sm">
                <li>
                  <IntentLink
                    className={SIDE_LINK}
                    href={repoPath(skill.repoId)}
                  >
                    All skills in this repository
                  </IntentLink>
                </li>
                {authorSlug && skill.authorName && onAuthorPage ? (
                  <li>
                    <IntentLink
                      className={SIDE_LINK}
                      href={`/authors/${authorSlug}`}
                    >
                      More skills by {skill.authorName}
                    </IntentLink>
                  </li>
                ) : null}
                <li>
                  <a
                    className={SIDE_LINK}
                    href={githubUrl}
                    rel="noopener noreferrer"
                    target="_blank"
                  >
                    {removedOn ? "Repository on GitHub" : "View on GitHub"}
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
                <ul className="mt-3 divide-y divide-line text-sm">
                  {copyRepos.slice(0, COPY_REPOS_SHOWN).map((repo) => {
                    const repoId = currentRepoId(repo.url);
                    return (
                      <li
                        key={repo.url}
                        className="flex items-baseline justify-between gap-3 py-2"
                      >
                        {repoPageIds.has(repoId) ? (
                          <IntentLink
                            className={`${SIDE_LINK} min-w-0 wrap-break-word`}
                            href={repoPath(repoId)}
                          >
                            {repoId}
                          </IntentLink>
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
                    <IntentLink
                      className={SIDE_LINK}
                      href={skillNamePath(nameSlug)}
                    >
                      Every repository and version of {nameSlug}
                    </IntentLink>
                  </p>
                ) : null}
              </section>
            ) : nameSlug ? (
              <section className={`${SIDE_CARD} max-lg:order-3`}>
                <h2 className={SIDE_LABEL}>Other versions</h2>
                <p className="mt-3 text-sm">
                  <IntentLink
                    className={SIDE_LINK}
                    href={skillNamePath(nameSlug)}
                  >
                    Every repository and version of {nameSlug}
                  </IntentLink>
                </p>
              </section>
            ) : null}

            {/* Stays in view beside a long SKILL.md. */}
            {sameRepoSkills.length > 0 ? (
              <section
                className={`${SIDE_CARD} max-lg:order-3 lg:sticky lg:top-20`}
              >
                <h2 className={SIDE_LABEL}>More from {skill.repoId}</h2>
                <ul className="mt-3 divide-y divide-line">
                  {sameRepoSkills.map((related) => (
                    <li key={related.id}>
                      <IntentLink
                        className="group block py-3"
                        href={skillPath(related.id)}
                      >
                        <span className="block font-semibold text-foreground transition-colors group-hover:text-brand">
                          {related.name}
                        </span>
                        <span className="mt-0.5 line-clamp-2 text-sm text-muted-foreground">
                          {related.description}
                        </span>
                      </IntentLink>
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}
          </aside>
        </div>

        {otherSkills.length > 0 ? (
          <section className="mt-16 border-t border-line pt-8">
            <h2 className="font-display text-2xl font-semibold tracking-tight text-foreground">
              Similar skills from other repositories
            </h2>
            <ul className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {otherSkills.map((related) => (
                <li key={related.id}>
                  <IntentLink
                    className="group block h-full rounded-xl border border-line bg-card p-5 transition-colors hover:border-brand"
                    href={skillPath(related.id)}
                  >
                    <span className="block truncate font-display text-lg font-semibold tracking-tight text-foreground transition-colors group-hover:text-brand">
                      {related.name}
                    </span>
                    <span className="block truncate font-mono text-xs text-muted-foreground">
                      {related.repoId}
                    </span>
                    <span className="mt-2 line-clamp-3 text-sm text-muted-foreground">
                      {related.description}
                    </span>
                  </IntentLink>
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
