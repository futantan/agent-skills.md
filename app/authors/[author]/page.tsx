import { IntentLink } from "@/components/intent-link";
import { AuthorCardSnippet, AuthorShare } from "@/components/author-share";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { CarbonAdInCard } from "@/components/carbon-ad";
import { JsonLd } from "@/components/json-ld";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import {
  agentSkillsLabel,
  authorCardMarkdown,
  authorCardPath,
  authorCardStats,
  authorDescription,
  authorImagePath,
  authorPageIndexable,
  authorPath,
  authorShareLinks,
  authorShareText,
  authorTitle,
  type AuthorTotals,
  avatarAtSize,
  headlineRank,
  repositoriesLabel,
} from "@/lib/author-showcase";
import {
  AUTHOR_REPOSITORIES_WITH_SKILLS,
  fetchAuthorPage,
} from "@/lib/browse-queries";
import { cardSerif } from "@/app/authors/serif";
import { NOINDEX, pageMetadata } from "@/lib/page-metadata";
import { siteConfig } from "@/lib/site-config";
import {
  currentRepoId,
  isRealLicense,
  repoPath,
  skillPath,
  summarize,
} from "@/lib/skill-seo";
import { profilePageJsonLd } from "@/lib/structured-data";
import { ArrowUpRight, GitFork, Github, Star } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

export const revalidate = 300;

type AuthorPageProps = {
  params: Promise<{ author: string }>;
};

const number = (value: number) => value.toLocaleString("en-US");

const DESCRIPTION_PREVIEW_LENGTH = 180;

const EYEBROW = "text-sm font-semibold text-muted-foreground";
const SECTION_HEADING =
  "text-2xl font-semibold tracking-tight text-foreground sm:text-3xl";
const SECTION_INTRO = "mt-2 max-w-3xl text-sm leading-6 text-muted-foreground";
const TEXT_LINK =
  "font-semibold text-foreground underline decoration-primary/40 underline-offset-4 transition hover:text-primary";
const FACT = "inline-flex items-center gap-1";

// A long handle steps down in size instead of breaking in the middle.
function nameSize(name: string) {
  if (name.length <= 12) {
    return "text-5xl sm:text-7xl lg:text-8xl";
  }
  return name.length <= 20
    ? "text-4xl sm:text-6xl lg:text-7xl"
    : "text-3xl sm:text-5xl lg:text-6xl";
}

// How many of the skills have their SKILL.md on this site.
function fullPages({ skills, indexableSkills }: AuthorTotals) {
  if (indexableSkills === 0) {
    return "";
  }
  if (indexableSkills < skills) {
    return ` ${number(indexableSkills)} of them can be read here in full, SKILL.md included.`;
  }
  return skills === 1
    ? " It can be read here in full, SKILL.md included."
    : " All of them can be read here in full, SKILL.md included.";
}

async function loadAuthor({ params }: AuthorPageProps) {
  const { author } = await params;
  try {
    return await fetchAuthorPage(decodeURIComponent(author));
  } catch (error) {
    // A segment that is not valid percent-encoding names no author.
    if (error instanceof URIError) {
      return null;
    }
    throw error;
  }
}

export async function generateMetadata(
  props: AuthorPageProps
): Promise<Metadata> {
  const author = await loadAuthor(props);
  if (!author) {
    return { title: "Author not found", robots: NOINDEX };
  }

  const path = authorPath(author.slug);
  return {
    ...pageMetadata({
      title: authorTitle(author),
      description: authorDescription(author),
      path,
      type: "profile",
      image: {
        path: authorImagePath(author.slug),
        alt: `${authorShareText(author)}`,
      },
    }),
    ...(authorPageIndexable(author.totals.indexableSkills)
      ? { alternates: { canonical: path } }
      : { robots: NOINDEX }),
  };
}

export default async function AuthorPage(props: AuthorPageProps) {
  const author = await loadAuthor(props);
  if (!author) {
    notFound();
  }

  const { slug, name, totals, repositories, topSkills, copies, rank } = author;
  const path = authorPath(slug);
  const avatarUrl = avatarAtSize(author.avatarUrl, 256) ?? author.avatarUrl;
  const stats = authorCardStats({ totals, copiedBy: copies.repositoryCount });
  const headline = headlineRank(rank);
  const shareText = authorShareText(author);
  const withSkills = repositories.slice(0, AUTHOR_REPOSITORIES_WITH_SKILLS);
  const moreRepositories = repositories.slice(AUTHOR_REPOSITORIES_WITH_SKILLS);

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <SiteHeader />

      <main className="mx-auto container flex-1 px-4 py-8 sm:px-6 sm:py-12">
        <Breadcrumbs
          items={[
            { name: "authors", path: "/authors" },
            { name: slug, path },
          ]}
        />
        <JsonLd
          data={profilePageJsonLd({
            slug,
            name,
            path,
            description: authorDescription(author),
            githubUrl: author.url,
            avatarUrl: author.avatarUrl,
          })}
        />

        <section className="border-t-[6px] border-[#17201e] bg-[#f4eee1] text-[#17201e]">
          <div className="px-6 pb-8 sm:px-10 sm:pb-10 lg:px-14 lg:pb-12">
            <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 border-b border-[#cfc6b3] py-3.5 text-sm">
              <p className="font-semibold">Author profile</p>
              {author.url ? (
                <a
                  className="inline-flex items-center gap-1.5 text-[#6a6f69] underline decoration-[#cfc6b3] underline-offset-4 transition hover:text-[#0f5c55] hover:decoration-[#0f5c55]"
                  href={author.url}
                  rel="noopener noreferrer"
                  target="_blank"
                >
                  <Github className="size-3.5" />
                  {author.url.replace(/^https:\/\//, "")}
                  <ArrowUpRight className="size-3.5" />
                </a>
              ) : null}
            </div>

            <div className="mt-9 grid gap-x-12 gap-y-8 lg:mt-12 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end">
              <div className="min-w-0">
                <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:gap-7">
                  <img
                    alt={`${name} avatar`}
                    className="size-20 shrink-0 rounded-full border-2 border-[#17201e] bg-white object-cover sm:size-28 lg:size-32"
                    height={128}
                    src={avatarUrl}
                    width={128}
                  />
                  <div className="min-w-0">
                    <p
                      className={`${cardSerif.className} text-xl text-[#0f5c55] italic sm:text-2xl`}
                    >
                      Agent skills by
                    </p>
                    <h1
                      className={`${cardSerif.className} min-w-0 leading-[0.98] font-normal tracking-tight wrap-anywhere ${nameSize(name)}`}
                    >
                      {name}
                    </h1>
                  </div>
                </div>
                <p className="mt-6 max-w-2xl text-base leading-7 text-[#17201e]/75 sm:text-lg">
                  {agentSkillsLabel(totals.skills)} in{" "}
                  {repositoriesLabel(totals.repositories)} on GitHub.
                  {fullPages(totals)}
                </p>
              </div>

              {headline ? (
                <Link
                  className="group flex items-end gap-4 lg:flex-col lg:items-end lg:gap-1 lg:text-right"
                  href="/authors"
                >
                  <span
                    className={`${cardSerif.className} flex items-baseline leading-none text-[#0f5c55]`}
                  >
                    <span className="mr-2 text-3xl italic sm:text-4xl">
                      No.
                    </span>
                    <span className="text-7xl tracking-tight sm:text-8xl lg:text-9xl">
                      {number(headline.place)}
                    </span>
                  </span>
                  <span className="text-sm leading-5 text-[#6a6f69] lg:mt-2">
                    of {number(headline.authors)} authors,{" "}
                    <span className="whitespace-nowrap">
                      by {headline.by === "stars" ? "GitHub stars" : "skills"}{" "}
                      <span className="inline-block text-[#0f5c55] transition group-hover:translate-x-0.5">
                        →
                      </span>
                    </span>
                    {headline.by === "stars" && rank ? (
                      <span className="block text-[#6a6f69]/75">
                        No. {number(rank.bySkills)} by skills
                      </span>
                    ) : null}
                  </span>
                </Link>
              ) : null}
            </div>

            <dl className="mt-9 grid grid-cols-2 gap-x-6 gap-y-7 border-t-2 border-[#17201e] pt-6 sm:mt-10 lg:flex lg:gap-x-0">
              {stats.map(({ label, value, unit }) => (
                <div
                  key={label}
                  className="min-w-0 lg:flex-1 lg:border-l lg:border-[#cfc6b3] lg:pl-8 lg:first:border-l-0 lg:first:pl-0"
                >
                  <dt className="text-sm text-[#6a6f69]">{label}</dt>
                  <dd
                    className={`${cardSerif.className} mt-1 flex flex-wrap items-baseline gap-x-2 text-5xl leading-none tracking-tight sm:text-6xl xl:text-7xl`}
                  >
                    {number(value)}
                    {unit ? (
                      <span className="text-xl tracking-normal text-[#6a6f69] italic sm:text-2xl">
                        {unit}
                      </span>
                    ) : null}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
          <section
            aria-labelledby="share"
            className="order-2 flex flex-col rounded-2xl border border-border/50 bg-card/70 p-5 sm:p-7 lg:order-1"
          >
            <h2 className={EYEBROW} id="share">
              Share this page
            </h2>
            <p className="mt-3 text-xl leading-snug font-semibold tracking-tight text-balance text-foreground sm:text-2xl">
              {shareText}
            </p>
            <p className="mt-2 mb-5 font-mono text-xs break-all text-muted-foreground">
              {siteConfig.site.url.replace(/^https:\/\//, "")}
              {path}
            </p>
            <AuthorShare links={authorShareLinks(slug, shareText)} />

            <div className="mt-7 grid items-center gap-x-8 gap-y-5 border-t border-border/50 pt-7 xl:mt-auto xl:grid-cols-[minmax(0,24rem)_minmax(0,1fr)]">
              <img
                alt={`README card: ${shareText}`}
                className="h-auto w-full max-w-[495px] rounded-[14px] shadow-lg shadow-primary/15"
                height={195}
                src={authorCardPath(slug)}
                width={495}
              />
              <div className="min-w-0">
                <h3 className="text-lg font-semibold text-foreground">
                  Add this card to your README
                </h3>
                <p className="mt-1.5 mb-4 text-sm leading-6 text-muted-foreground">
                  Are you {name}? Paste this Markdown into a README or a GitHub
                  profile. The card follows the numbers on this page and links
                  back to it.
                </p>
                <AuthorCardSnippet markdown={authorCardMarkdown(slug, name)} />
              </div>
            </div>
          </section>
          <div className="order-1 min-h-32 lg:order-2">
            <CarbonAdInCard />
          </div>
        </div>

        <section aria-labelledby="top-skills" className="pt-12 sm:pt-16">
          <h2 className={SECTION_HEADING} id="top-skills">
            Top skills
          </h2>
          <p className={SECTION_INTRO}>
            Skills that can be read here in full come first, then the ones the
            most other repositories copied, then by the stars of their
            repository.
          </p>
          <ol className="mt-6 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {topSkills.map((skill, index) => (
              <li key={skill.id}>
                <IntentLink
                  className="group relative flex h-full flex-col overflow-hidden rounded-2xl border border-border/60 bg-card p-6 transition duration-200 hover:-translate-y-0.5 hover:border-primary/50 hover:shadow-xl hover:shadow-primary/10"
                  href={skillPath(skill.id)}
                >
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute -top-5 right-3 font-mono text-8xl font-medium tracking-tighter text-foreground/4 transition group-hover:text-primary/15"
                  >
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <span className="font-mono text-xs break-all text-primary">
                    {skill.repoId}
                  </span>
                  <h3 className="mt-2 text-xl font-semibold tracking-tight wrap-anywhere text-foreground transition-colors group-hover:text-primary">
                    {skill.name}
                  </h3>
                  <p className="mt-3 mb-5 text-sm leading-6 text-muted-foreground">
                    {summarize(skill.description, DESCRIPTION_PREVIEW_LENGTH)}
                  </p>
                  <ul className="mt-auto flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-border/50 pt-4 text-xs text-muted-foreground">
                    <li className={FACT}>
                      <Star aria-hidden="true" className="size-3.5" />
                      {number(skill.stars)}
                      <span className="sr-only"> repository stars</span>
                    </li>
                    {skill.words > 0 ? (
                      <li>SKILL.md {number(skill.words)} words</li>
                    ) : null}
                    {isRealLicense(skill.license) ? (
                      <li>{skill.license}</li>
                    ) : null}
                    {skill.copies > 0 ? (
                      <li className="font-semibold text-foreground">
                        Copied by {number(skill.copies)}{" "}
                        {skill.copies === 1 ? "repository" : "repositories"}
                      </li>
                    ) : null}
                  </ul>
                </IntentLink>
              </li>
            ))}
          </ol>
        </section>

        <section aria-labelledby="repositories" className="pt-12 sm:pt-16">
          <h2 className={SECTION_HEADING} id="repositories">
            {totals.repositories === 1 ? "Repository" : "Repositories"}
          </h2>
          <p className={SECTION_INTRO}>
            {repositoriesLabel(totals.repositories)} with skills by {name}.
            Stars and forks are GitHub&apos;s counts for the whole repository.
            {totals.stars > 0
              ? ` The total at the top adds up the stars of the repositories ${name} owns.`
              : ""}
          </p>
          <ul className="mt-6 grid gap-4 lg:grid-cols-2">
            {withSkills.map((repo) => {
              const more = repo.skillCount - repo.skills.length;
              return (
                <li
                  key={repo.id}
                  className="flex min-w-0 flex-col rounded-2xl border border-border/60 bg-card/70 p-5 sm:p-6"
                >
                  <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                    <h3 className="min-w-0 font-mono text-base font-semibold break-all text-foreground">
                      <IntentLink
                        className="transition-colors hover:text-primary"
                        href={repoPath(repo.id)}
                      >
                        {repo.id}
                      </IntentLink>
                    </h3>
                    <span className="shrink-0 font-mono text-xs text-muted-foreground">
                      {number(repo.skillCount)}{" "}
                      {repo.skillCount === 1 ? "skill" : "skills"}
                    </span>
                  </div>
                  <ul className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                    <li className={FACT}>
                      <Star aria-hidden="true" className="size-3.5" />
                      {number(repo.stars)}
                      <span className="sr-only"> stars</span>
                    </li>
                    {repo.forks > 0 ? (
                      <li className={FACT}>
                        <GitFork aria-hidden="true" className="size-3.5" />
                        {number(repo.forks)}
                        <span className="sr-only"> forks</span>
                      </li>
                    ) : null}
                    {isRealLicense(repo.license) ? (
                      <li>{repo.license}</li>
                    ) : null}
                    {repo.owned ? null : (
                      <li>
                        Repository of {currentRepoId(repo.url).split("/")[0]}
                      </li>
                    )}
                  </ul>
                  <ul className="mt-4 flex flex-wrap gap-2">
                    {repo.skills.map((skill) => (
                      <li key={skill.id} className="max-w-full">
                        <IntentLink
                          className="inline-block max-w-full truncate rounded-full border border-border/70 bg-background px-3 py-1 align-top text-sm font-medium text-foreground transition hover:border-primary/60 hover:text-primary"
                          href={skillPath(skill.id)}
                        >
                          {skill.name}
                        </IntentLink>
                      </li>
                    ))}
                  </ul>
                  {more > 0 ? (
                    <p className="mt-auto pt-4 text-sm text-muted-foreground">
                      <IntentLink
                        className={TEXT_LINK}
                        href={repoPath(repo.id)}
                      >
                        {number(more)} more in this repository
                      </IntentLink>{" "}
                      <span className="text-primary">→</span>
                    </p>
                  ) : null}
                </li>
              );
            })}
          </ul>
          {moreRepositories.length > 0 ? (
            <ul className="mt-4 flex flex-wrap gap-2">
              {moreRepositories.map((repo) => (
                <li key={repo.id} className="max-w-full">
                  <IntentLink
                    className="inline-flex max-w-full items-center gap-2 rounded-full border border-border/60 bg-card/60 px-3 py-1.5 font-mono text-xs break-all text-foreground transition hover:border-primary/50 hover:text-primary"
                    href={repoPath(repo.id)}
                  >
                    {repo.id}
                    <span className="text-muted-foreground">
                      {number(repo.skillCount)}
                    </span>
                  </IntentLink>
                </li>
              ))}
            </ul>
          ) : null}
        </section>

        {copies.repositoryCount > 0 ? (
          <section aria-labelledby="copied" className="pt-12 sm:pt-16">
            <div className="grid gap-8 rounded-3xl border border-primary/25 bg-primary/6 p-6 sm:p-10 lg:grid-cols-[18rem_minmax(0,1fr)] lg:gap-12">
              <div>
                <p className={EYEBROW}>Copied by</p>
                <h2
                  className="mt-3 flex flex-wrap items-baseline gap-x-3 text-foreground"
                  id="copied"
                >
                  <span className="text-7xl leading-none font-bold tracking-tighter tabular-nums text-primary sm:text-8xl">
                    {number(copies.repositoryCount)}
                  </span>
                  <span className="text-lg font-semibold">
                    {copies.repositoryCount === 1
                      ? "repository"
                      : "repositories"}
                  </span>
                </h2>
                <p className="mt-4 text-sm leading-6 text-muted-foreground">
                  Other repositories in the directory carry a copy of{" "}
                  {number(copies.skillCount)}{" "}
                  {copies.skillCount === 1 ? "skill" : "skills"} by {name}. A
                  copy is a SKILL.md with the same text as the original.
                </p>
              </div>
              <div className="grid min-w-0 gap-8 sm:grid-cols-2">
                <div className="min-w-0">
                  <h3 className={EYEBROW}>Most copied skills</h3>
                  <ol className="mt-3 divide-y divide-primary/15">
                    {copies.skills.map((skill) => (
                      <li
                        key={skill.id}
                        className="flex items-baseline justify-between gap-4 py-2.5"
                      >
                        <IntentLink
                          className="min-w-0 truncate font-semibold text-foreground transition-colors hover:text-primary"
                          href={skillPath(skill.id)}
                        >
                          {skill.name}
                        </IntentLink>
                        <span className="shrink-0 font-mono text-xs text-muted-foreground tabular-nums">
                          {number(skill.count)}{" "}
                          {skill.count === 1 ? "copy" : "copies"}
                        </span>
                      </li>
                    ))}
                  </ol>
                </div>
                <div className="min-w-0">
                  <h3 className={EYEBROW}>Repositories with copies</h3>
                  <ul className="mt-3 divide-y divide-primary/15">
                    {copies.repositories.map((repo) => (
                      <li
                        key={repo.id}
                        className="flex items-baseline justify-between gap-4 py-2.5"
                      >
                        <IntentLink
                          className="min-w-0 truncate font-mono text-sm text-foreground transition-colors hover:text-primary"
                          href={repoPath(repo.id)}
                        >
                          {repo.id}
                        </IntentLink>
                        <span className="shrink-0 font-mono text-xs text-muted-foreground tabular-nums">
                          ★ {number(repo.stars)}
                        </span>
                      </li>
                    ))}
                  </ul>
                  {copies.repositoryCount > copies.repositories.length ? (
                    <p className="mt-3 text-xs text-muted-foreground">
                      and{" "}
                      {number(
                        copies.repositoryCount - copies.repositories.length
                      )}{" "}
                      more with fewer stars.
                    </p>
                  ) : null}
                </div>
              </div>
            </div>
          </section>
        ) : null}

        <p className="pt-12 text-sm leading-6 text-muted-foreground sm:pt-16">
          See{" "}
          <Link className={TEXT_LINK} href="/authors">
            all authors
          </Link>{" "}
          ranked by stars, or{" "}
          <Link className={TEXT_LINK} href="/submit">
            submit a repository
          </Link>{" "}
          that is missing here.
        </p>
      </main>

      <SiteFooter />
    </div>
  );
}
