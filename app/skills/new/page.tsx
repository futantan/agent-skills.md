import { Breadcrumbs } from "@/components/breadcrumbs";
import { CarbonAdSlot } from "@/components/carbon-ad";
import { IntentLink } from "@/components/intent-link";
import { JsonLd } from "@/components/json-ld";
import { PageTitle, RepoId } from "@/components/page-intro";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { COLLECTIONS_PATH } from "@/lib/collections";
import {
  fetchNewRepos,
  groupByWeek,
  NEW_REPOS_DAYS,
  NEW_REPOS_MIN_STARS,
  NEW_REPOS_PATH,
  type NewRepo,
} from "@/lib/new-repos";
import { NOINDEX, pageMetadata } from "@/lib/page-metadata";
import { repoPath, skillPath } from "@/lib/skill-seo";
import { collectionJsonLd } from "@/lib/structured-data";
import { Star } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

// Rendered on request: the build has no route to the database. The query
// behind it is cached for an hour.
export const dynamic = "force-dynamic";

const HEADING = "New Claude skills and agent skills";
const DESCRIPTION = `New and trending Claude skills and agent skills, from GitHub repositories created in the last ${NEW_REPOS_DAYS} days, with stars per day and a link to each SKILL.md.`;

const TEXT_LINK =
  "font-semibold text-foreground underline decoration-brand/50 underline-offset-4 transition hover:text-brand";

const SECTION_HEADING =
  "font-display text-2xl font-semibold tracking-tight text-foreground";

const number = (value: number) => value.toLocaleString("en-US");

const longDate = (date: string) =>
  new Date(date).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });

export async function generateMetadata(): Promise<Metadata> {
  const repos = await fetchNewRepos();
  return {
    ...pageMetadata({
      title: "New and Trending Claude Skills and Agent Skills",
      description: DESCRIPTION,
      path: NEW_REPOS_PATH,
    }),
    ...(repos.length > 0
      ? { alternates: { canonical: NEW_REPOS_PATH } }
      : { robots: NOINDEX }),
  };
}

export default async function NewSkillsPage() {
  const repos = await fetchNewRepos();
  const lastAdded = repos
    .map(({ addedHere }) => addedHere)
    .sort()
    .at(-1);

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <SiteHeader />

      <main className="mx-auto container flex-1 px-4 py-6 sm:px-6 sm:py-8">
        <Breadcrumbs
          items={[
            { name: "skills", path: "/skills" },
            { name: "new", path: NEW_REPOS_PATH },
          ]}
        />
        {repos.length > 0 ? (
          <JsonLd
            data={collectionJsonLd({
              name: HEADING,
              description: DESCRIPTION,
              path: NEW_REPOS_PATH,
              items: repos.flatMap(({ skills }) =>
                skills.map(({ id, name }) => ({ name, path: skillPath(id) }))
              ),
            })}
          />
        ) : null}

        <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_23.5rem]">
          <div className="min-w-0">
            <PageTitle>{HEADING}</PageTitle>
            {lastAdded ? (
              <p className="mt-4 text-sm text-muted-foreground sm:text-[15px]">
                {number(repos.length)}{" "}
                {repos.length === 1 ? "repository" : "repositories"} · last
                addition on{" "}
                <time dateTime={lastAdded}>{longDate(lastAdded)}</time>
              </p>
            ) : null}
            <p className="mt-5 max-w-[68ch] text-base leading-7 text-foreground/80 sm:text-[17px]">
              Skills for Claude Code, Codex and other agents, from GitHub
              repositories created in the last {NEW_REPOS_DAYS} days. The newest
              week comes first, and inside a week the repositories that gain
              stars fastest.
            </p>
          </div>
          <CarbonAdSlot className="max-sm:-mx-4 max-sm:w-auto" />
        </div>

        {repos.length > 0 ? (
          groupByWeek(repos).map(({ monday, repos: created }) => (
            <section
              key={monday}
              aria-labelledby={`week-${monday.slice(0, 10)}`}
              className="pt-12"
            >
              <h2
                className={SECTION_HEADING}
                id={`week-${monday.slice(0, 10)}`}
              >
                Created in the week of {longDate(monday)}
              </h2>
              <ul className="mt-5 border-b border-line">
                {created.map((repo) => (
                  <li key={repo.id} className="border-t border-line">
                    <NewRepoRow repo={repo} />
                  </li>
                ))}
              </ul>
            </section>
          ))
        ) : (
          <p className="mt-12 max-w-[68ch] border-y border-line py-6 text-base leading-7 text-foreground/80">
            No repository is on this list right now. The{" "}
            <Link className={TEXT_LINK} href="/skills">
              most starred skills
            </Link>{" "}
            and the{" "}
            <Link className={TEXT_LINK} href={COLLECTIONS_PATH}>
              collections by topic
            </Link>{" "}
            are always there.
          </p>
        )}

        <section aria-labelledby="how" className="pt-14">
          <h2 className={SECTION_HEADING} id="how">
            How a repository gets on this list
          </h2>
          <div className="mt-3 max-w-[68ch] space-y-4 text-base leading-7 text-foreground/80">
            <p>
              It was created on GitHub in the last {NEW_REPOS_DAYS} days, has{" "}
              {number(NEW_REPOS_MIN_STARS)} stars or more and contains SKILL.md
              files. We search GitHub for such repositories and look at each one
              before we list it, because some only point to a download. We do
              not run the skills or check them for security.
            </p>
            <p>
              Stars belong to the whole repository and date from the last time
              we read it. Stars per day are those stars divided by the days
              since the repository was created. After {NEW_REPOS_DAYS} days a
              repository leaves this list, and its skills stay in the directory.
            </p>
            <p>
              Yours is missing?{" "}
              <Link className={TEXT_LINK} href="/submit">
                Submit the repository
              </Link>
              . For older skills, see{" "}
              <Link className={TEXT_LINK} href="/skills">
                every skill by stars
              </Link>{" "}
              or{" "}
              <Link className={TEXT_LINK} href="/repos">
                all repositories
              </Link>
              .
            </p>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}

function NewRepoRow({ repo }: { repo: NewRepo }) {
  return (
    <article className="grid grid-cols-[2.5rem_minmax(0,1fr)] gap-x-4 gap-y-3 py-5 md:grid-cols-[2.5rem_minmax(0,1fr)_11rem]">
      {repo.avatarUrl ? (
        <img
          alt=""
          className="size-10 rounded-full border border-line bg-card object-cover"
          height={40}
          loading="lazy"
          src={repo.avatarUrl}
          width={40}
        />
      ) : (
        <span />
      )}
      <div className="min-w-0">
        <h3 className="font-display text-lg leading-6 font-semibold tracking-tight wrap-anywhere text-foreground">
          <IntentLink
            className="transition-colors hover:text-brand"
            href={repoPath(repo.id)}
          >
            <RepoId id={repo.id} />
          </IntentLink>
        </h3>
        {repo.lead.description ? (
          <p className="mt-1 max-w-[80ch] text-sm leading-6 wrap-break-word text-foreground/75">
            {repo.lead.description}
          </p>
        ) : null}
        {repo.skills.length > 0 ? (
          <ul className="mt-3 flex flex-wrap gap-2">
            {repo.skills.map(({ id, name }) => (
              <li key={id} className="min-w-0">
                <IntentLink
                  className="inline-block rounded-lg border border-line bg-card px-3 py-1.5 text-sm font-medium wrap-anywhere text-foreground transition hover:border-brand hover:text-brand"
                  href={skillPath(id)}
                >
                  {name}
                </IntentLink>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
      <dl className="col-start-2 flex flex-wrap items-baseline gap-x-4 gap-y-1 text-[13px] text-muted-foreground tabular-nums md:col-start-3 md:row-start-1 md:flex-col md:items-end md:gap-y-1.5">
        <div className="inline-flex items-center gap-1.5 text-sm font-medium text-foreground">
          <dt>
            <Star aria-hidden="true" className="size-3.5 text-brand" />
            <span className="sr-only">Stars</span>
          </dt>
          <dd>{number(repo.stars)}</dd>
        </div>
        <div>
          <dt className="sr-only">Stars per day</dt>
          <dd>{number(repo.starsPerDay)} a day</dd>
        </div>
        <div>
          <dt className="sr-only">Created on GitHub</dt>
          <dd>
            created{" "}
            <time dateTime={repo.createdOnGitHub}>
              {new Date(repo.createdOnGitHub).toLocaleDateString("en-GB", {
                day: "numeric",
                month: "short",
                timeZone: "UTC",
              })}
            </time>
          </dd>
        </div>
      </dl>
    </article>
  );
}
