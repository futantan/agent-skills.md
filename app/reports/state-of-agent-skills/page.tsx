import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { pageMetadata } from "@/lib/page-metadata";
import {
  fetchStateOfAgentSkills,
  STARRED,
  type StateOfAgentSkills,
} from "@/lib/report-queries";
import { siteConfig } from "@/lib/site-config";
import { skillPath, summarize } from "@/lib/skill-seo";
import type { Metadata } from "next";
import Link from "next/link";
import { cache, type ReactNode } from "react";

import {
  LARGEST_SHOWN,
  monthLabel,
  NO_LICENSE,
  OTHER_LICENSES,
  percent,
  UNRECOGNIZED_LICENSE,
  withRunningTotal,
} from "./stats";

// The build cannot reach the database; the queries are cached for a day.
export const dynamic = "force-dynamic";

const PATH = "/reports/state-of-agent-skills";
const TITLE = "State of Agent Skills";
const DESCRIPTION_PREVIEW_LENGTH = 110;

// generateMetadata and the page share one read per request.
const loadReport = cache(() => fetchStateOfAgentSkills());

const count = (value: number) => value.toLocaleString("en-US");

export async function generateMetadata(): Promise<Metadata> {
  const report = await loadReport();
  return {
    ...pageMetadata({
      title: `${TITLE}: Data from ${count(report.repositories)} GitHub Repositories`,
      description: `Figures from ${count(report.skills)} Agent Skills in ${count(report.repositories)} public GitHub repositories: how many are copies, how long a SKILL.md is, licenses, tags and the most copied skills.`,
      path: PATH,
      type: "article",
    }),
    alternates: { canonical: PATH },
  };
}

const LINK =
  "font-semibold text-foreground underline decoration-primary/40 underline-offset-4 transition hover:text-primary";

function Section({
  number,
  title,
  children,
}: {
  number: number;
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="mt-14 sm:mt-16">
      <div className="flex gap-3 sm:gap-4">
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-primary/40 bg-primary/10 font-mono text-xs font-semibold text-primary">
          {String(number).padStart(2, "0")}
        </span>
        <h2 className="min-w-0 text-xl font-semibold tracking-tight text-balance text-foreground sm:text-2xl">
          {title}
        </h2>
      </div>
      <div className="mt-5 space-y-5 text-sm leading-6 text-muted-foreground sm:text-base sm:leading-7">
        {children}
      </div>
    </section>
  );
}

// What a figure counts and where it stops being reliable.
function Scope({ counts, limits }: { counts: ReactNode; limits: ReactNode }) {
  return (
    <dl className="space-y-2 border-l-2 border-border pl-4 text-xs leading-5 text-muted-foreground sm:text-sm sm:leading-6">
      <div>
        <dt className="inline font-semibold text-foreground">
          What it counts.{" "}
        </dt>
        <dd className="inline">{counts}</dd>
      </div>
      <div>
        <dt className="inline font-semibold text-foreground">Limits. </dt>
        <dd className="inline">{limits}</dd>
      </div>
    </dl>
  );
}

type Bar = { key: string; label: ReactNode; value: number; note?: string };

// Bars drawn against the largest value. On a narrow screen the label and the
// number share a line and the bar takes the next one.
function Bars({
  rows,
  caption,
  wideLabels = false,
}: {
  rows: Bar[];
  caption: string;
  // For labels that carry a sentence.
  wideLabels?: boolean;
}) {
  const largest = Math.max(1, ...rows.map((row) => row.value));
  return (
    <figure className="rounded-2xl border border-border/40 bg-card/50 p-4 sm:p-6">
      <figcaption className="font-mono text-[11px] uppercase tracking-[0.2em] text-muted-foreground">
        {caption}
      </figcaption>
      <ul className="mt-4 space-y-3.5 sm:space-y-2.5">
        {rows.map((row) => (
          <li
            key={row.key}
            className={`grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-3 gap-y-1.5 sm:items-center ${
              // Fixed columns, so every bar is drawn on a track as long.
              wideLabels
                ? "sm:grid-cols-[22rem_minmax(0,1fr)_3rem]"
                : "sm:grid-cols-[11rem_minmax(0,1fr)_13rem]"
            }`}
          >
            <span className="min-w-0 text-sm leading-5 wrap-break-word text-foreground">
              {row.label}
            </span>
            <span className="text-right font-mono text-xs tabular-nums text-foreground sm:order-3 sm:text-sm">
              {count(row.value)}
              {row.note ? (
                <span className="text-muted-foreground"> · {row.note}</span>
              ) : null}
            </span>
            <span className="col-span-2 block h-2.5 overflow-hidden rounded-full bg-muted sm:order-2 sm:col-span-1">
              <span
                className="block h-full rounded-full bg-primary/80"
                style={{
                  // A value that is not zero stays visible.
                  width: `${row.value > 0 ? Math.max(0.5, (row.value / largest) * 100) : 0}%`,
                }}
              />
            </span>
          </li>
        ))}
      </ul>
    </figure>
  );
}

function DataTable({
  caption,
  head,
  rows,
}: {
  caption: string;
  head: [string, string, string];
  rows: { key: string; name: ReactNode; first: string; second: string }[];
}) {
  return (
    <div className="overflow-hidden rounded-2xl border border-border/40 bg-card/50">
      <table className="w-full table-fixed text-left text-sm">
        <caption className="px-4 pt-4 text-left font-mono text-[11px] uppercase tracking-[0.2em] text-muted-foreground sm:px-6 sm:pt-6">
          {caption}
        </caption>
        <thead>
          <tr className="text-xs text-muted-foreground">
            <th className="px-4 pt-4 pb-2 font-medium sm:px-6" scope="col">
              {head[0]}
            </th>
            <th
              className="w-20 px-2 pt-4 pb-2 text-right font-medium sm:w-28"
              scope="col"
            >
              {head[1]}
            </th>
            <th
              className="w-20 py-2 pt-4 pr-4 pl-2 text-right font-medium sm:w-28 sm:pr-6"
              scope="col"
            >
              {head[2]}
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.key} className="border-t border-border/40">
              <th
                className="px-4 py-2.5 font-normal wrap-break-word text-foreground sm:px-6"
                scope="row"
              >
                {row.name}
              </th>
              <td className="px-2 py-2.5 text-right font-mono text-xs tabular-nums text-foreground sm:text-sm">
                {row.first}
              </td>
              <td className="py-2.5 pr-4 pl-2 text-right font-mono text-xs tabular-nums text-foreground sm:pr-6 sm:text-sm">
                {row.second}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function RepoTable({
  caption,
  repos,
}: {
  caption: string;
  repos: StateOfAgentSkills["largest"];
}) {
  return (
    <DataTable
      caption={caption}
      head={["Repository", "Skills", "Stars"]}
      rows={repos.map((repo) => ({
        key: repo.name,
        name: (
          <Link className="transition hover:text-primary" href={repo.path}>
            {repo.name}
          </Link>
        ),
        first: count(repo.skillCount),
        second: count(repo.stars),
      }))}
    />
  );
}

function sumOf<Row>(rows: Row[], valueOf: (row: Row) => number) {
  return rows.reduce((sum, row) => sum + valueOf(row), 0);
}

export default async function StateOfAgentSkillsPage() {
  const report = await loadReport();
  const { words } = report;
  const computedAt = new Date(report.computedAt);
  const computedOn = computedAt.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });

  const surplus = report.skills - report.distinctSkills;
  const underOtherNames = report.records - report.skills;
  const mostCopied = report.mostCopied[0];
  const template = report.mostCopied.find(({ description }) =>
    description.startsWith("Replace with description")
  );
  const single = report.sizeBuckets[0];
  // No stars, 1 to 9 and 10 to 99.
  const underHundredStars = sumOf(
    report.starBuckets.slice(0, 3),
    (bucket) => bucket.skills
  );
  const noLicense = report.licenses.find(({ label }) => label === NO_LICENSE);
  const topLicense = report.licenses.find(
    ({ label }) =>
      ![NO_LICENSE, UNRECOGNIZED_LICENSE, OTHER_LICENSES].includes(label)
  );
  const months = withRunningTotal(report.months);
  const halfway = months.find(({ total }) => total * 2 >= report.skills);
  const lastMonth = months.at(-1);

  const summary = [
    {
      value: count(report.distinctSkills),
      text: `distinct skills among the ${count(report.skills)} listed, from ${count(report.repositories)} GitHub repositories`,
    },
    {
      value: percent(report.largestSkills, report.skills),
      text: `of all listed skills sit in the ${LARGEST_SHOWN} largest repositories`,
    },
    ...(mostCopied
      ? [
          {
            value: count(mostCopied.repos),
            text: `repositories carry ${mostCopied.name}, the most copied skill`,
          },
        ]
      : []),
    {
      value: count(words.p50),
      text: `words in the median SKILL.md, among the ${count(words.files)} files stored here`,
    },
  ];

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <SiteHeader />

      <main className="relative flex-1">
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <div className="absolute inset-x-0 top-0 h-72 bg-[radial-gradient(circle_at_top,rgba(56,189,248,0.16),transparent_65%)]" />
        </div>

        <article className="relative mx-auto w-full max-w-3xl px-4 py-12 sm:px-6 sm:py-20">
          <p className="font-mono text-xs uppercase tracking-[0.3em] text-muted-foreground">
            Data report
          </p>
          <h1 className="mt-4 text-3xl font-semibold tracking-tight text-foreground sm:text-5xl">
            {TITLE}
          </h1>
          <p className="mt-4 text-base leading-7 text-muted-foreground">
            What the SKILL.md files in public GitHub repositories look like,
            measured on the {count(report.skills)} skills that{" "}
            {siteConfig.site.name} lists: who holds them, how many are copies,
            how long they are and how they are licensed. Each figure says what
            it counts and where it stops being reliable.
          </p>
          <p className="mt-4 font-mono text-xs text-muted-foreground">
            Data computed on{" "}
            <time dateTime={report.computedAt}>{computedOn}</time> (UTC) and
            recomputed at most once a day.
          </p>

          <ul className="mt-10 grid gap-3 sm:grid-cols-2">
            {summary.map(({ value, text }) => (
              <li
                key={text}
                className="rounded-2xl border border-border/40 bg-card/60 p-5 shadow-sm shadow-primary/5"
              >
                <span className="block text-3xl font-semibold tracking-tight tabular-nums text-foreground sm:text-4xl">
                  {value}
                </span>
                <span className="mt-2 block text-sm leading-6 text-muted-foreground">
                  {text}
                </span>
              </li>
            ))}
          </ul>

          <Section
            number={1}
            title={`${count(report.skills)} listed skills are ${count(report.distinctSkills)} distinct ones`}
          >
            <p>
              {count(surplus)} listings ({percent(surplus, report.skills)})
              repeat a skill that is already listed from another repository.{" "}
              {count(report.sharedSkills)} skills are in more than one
              repository; together they account for {count(report.sharedCopies)}{" "}
              listings.
            </p>
            <Bars
              caption="From database rows to distinct skills"
              rows={[
                {
                  key: "records",
                  label: "Skill rows stored",
                  value: report.records,
                },
                {
                  key: "skills",
                  label: "Each repository counted once",
                  value: report.skills,
                },
                {
                  key: "distinct",
                  label: "Distinct skills",
                  value: report.distinctSkills,
                },
              ]}
            />
            <Scope
              counts={
                <>
                  A listing is one skill in one repository. A repository that
                  was renamed is stored under each of its names, so the{" "}
                  {count(report.repoIds)} stored repository ids that hold skills
                  are {count(report.repositories)} repositories; counting each
                  under the id with the most skills removes{" "}
                  {count(underOtherNames)} rows. Two listings are the same skill
                  when their name, ignoring letter case, and their description
                  are identical.
                </>
              }
              limits={
                <>
                  A copy whose description was edited counts as a new skill, and
                  two unrelated skills with the same name and description would
                  count as one. Descriptions are compared because the file
                  itself is stored for only{" "}
                  {percent(words.storedBodies, report.records)} of the rows.
                </>
              }
            />
          </Section>

          {mostCopied ? (
            <Section
              number={2}
              title={`${mostCopied.name} is in ${count(mostCopied.repos)} repositories, more than any other skill`}
            >
              {template ? (
                <p>
                  The list includes{" "}
                  <Link className={LINK} href={skillPath(template.id)}>
                    {template.name}
                  </Link>
                  , whose description still reads “{template.description}”: it
                  is in {count(template.repos)} repositories.
                </p>
              ) : null}
              <Bars
                caption="Repositories carrying the same skill"
                wideLabels
                rows={report.mostCopied.map((skill) => ({
                  key: skill.id,
                  label: (
                    <>
                      <Link
                        className="font-semibold transition hover:text-primary"
                        href={skillPath(skill.id)}
                      >
                        {skill.name}
                      </Link>
                      <span className="mt-0.5 block text-xs leading-4 text-muted-foreground">
                        {summarize(
                          skill.description,
                          DESCRIPTION_PREVIEW_LENGTH
                        )}
                      </span>
                    </>
                  ),
                  value: skill.repos,
                }))}
              />
              <Scope
                counts={
                  <>
                    Repositories holding a skill with this name and this exact
                    description. Each name links to one of the copies: the one
                    indexed here or, when none is, the one in the most starred
                    repository that still has the name it is stored under.
                  </>
                }
                limits={
                  <>
                    The linked copy is not necessarily the original; nothing
                    here records who wrote a skill first. A skill whose
                    description changed between versions appears once per
                    version, which splits its count.
                  </>
                }
              />
            </Section>
          ) : null}

          <Section
            number={3}
            title={`${LARGEST_SHOWN} repositories hold ${percent(report.largestSkills, report.skills)} of all skills; half of the repositories hold ${report.medianSkills === 1 ? "one" : `${count(report.medianSkills)} or fewer`}`}
          >
            <p>
              {count(single.repositories)} repositories (
              {percent(single.repositories, report.repositories)}) list a single
              skill. One repository in ten lists {count(report.p90Skills)} or
              more.
            </p>
            <Bars
              caption="Repositories by number of skills"
              rows={report.sizeBuckets.map((bucket) => ({
                key: bucket.label,
                label: bucket.label,
                value: bucket.repositories,
                note: `${percent(bucket.skills, report.skills)} of skills`,
              }))}
            />
            <RepoTable
              caption={`The ${LARGEST_SHOWN} largest repositories`}
              repos={report.largest}
            />
            <Scope
              counts={
                <>
                  Skills listed per repository, each repository counted once.
                  The share next to a bar is the part of all listed skills held
                  by the repositories in that range.
                </>
              }
              limits={
                <>
                  A count is what the crawler found when it last read the
                  repository, so skills deleted since may still be included. A
                  renamed repository whose old address was never read again
                  counts as two.
                </>
              }
            />
          </Section>

          <Section
            number={4}
            title={`${percent(underHundredStars, report.skills)} of skills are in repositories with fewer than 100 stars`}
          >
            <Bars
              caption="Repositories by GitHub stars"
              rows={report.starBuckets.map((bucket) => ({
                key: bucket.label,
                label: bucket.label,
                value: bucket.repositories,
                note: `${percent(bucket.skills, report.skills)} of skills`,
              }))}
            />
            <RepoTable
              caption="The most starred repositories that hold skills"
              repos={report.mostStarred}
            />
            <Scope
              counts={
                <>
                  The stars of the repository, as GitHub reported them when the
                  repository was last read. They belong to the whole repository,
                  not to any skill in it.
                </>
              }
              limits={
                <>
                  A star count dates from the last time its repository was read,
                  so some may be months old. “No stars” includes repositories
                  whose count could not be read.
                </>
              }
            />
          </Section>

          <Section
            number={5}
            title={`The median SKILL.md is ${count(words.p50)} words long; ${percent(words.under200, words.files)} are under 200 words`}
          >
            <p>
              A quarter of the files have {count(words.p25)} words or fewer and
              a quarter have {count(words.p75)} or more. One in ten reaches{" "}
              {count(words.p90)} words, one in a hundred {count(words.p99)}; the
              longest has {count(words.max)}.
            </p>
            <Bars
              caption="SKILL.md files by word count"
              rows={[
                { key: "0", label: "Under 200 words", value: words.under200 },
                { key: "200", label: "200 to 499", value: words.from200 },
                { key: "500", label: "500 to 999", value: words.from500 },
                { key: "1000", label: "1,000 to 1,999", value: words.from1000 },
                { key: "2000", label: "2,000 to 4,999", value: words.from2000 },
                { key: "5000", label: "5,000 or more", value: words.from5000 },
              ].map((row) => ({
                ...row,
                note: percent(row.value, words.files),
              }))}
            />
            <Scope
              counts={
                <>
                  Words separated by spaces, tabs or line breaks in the file
                  after its frontmatter, over the {count(words.files)} different
                  files stored here. A file stored for several listings counts
                  once.
                </>
              }
              limits={
                <>
                  The file is stored for {count(words.storedBodies)} of{" "}
                  {count(report.records)} rows, and not at random:{" "}
                  {count(words.storedInStarred)} of them are in repositories
                  with at least {count(STARRED)} stars, which are fetched first.
                  The figures describe that part, not every SKILL.md on GitHub.
                  Text written without spaces between words, as in Chinese or
                  Japanese, counts low.
                </>
              }
            />
          </Section>

          {noLicense ? (
            <Section
              number={6}
              title={`${percent(noLicense.repositories, report.repositories)} of repositories have no license that GitHub detects${topLicense ? `; ${topLicense.label} is the most common license, on ${percent(topLicense.repositories, report.repositories)}` : ""}`}
            >
              <Bars
                caption="Repositories by license"
                rows={report.licenses.map((license) => ({
                  key: license.label,
                  label: license.label,
                  value: license.repositories,
                  note: percent(license.repositories, report.repositories),
                }))}
              />
              <Scope
                counts={
                  <>
                    The license GitHub reports for the repository, by its SPDX
                    identifier, each repository counted once.
                  </>
                }
                limits={
                  <>
                    It is the license of the repository, not a statement about
                    each skill: a SKILL.md can name its own license in its
                    frontmatter, which is not counted here. “No license
                    detected” includes repositories whose details could not be
                    read.
                  </>
                }
              />
            </Section>
          ) : null}

          <Section
            number={7}
            title={`${percent(report.tagged, report.skills)} of skills declare tags and ${percent(report.categorized, report.skills)} a category`}
          >
            <p>
              {count(report.tagged)} of {count(report.skills)} listed skills
              carry at least one tag, and {count(report.categorized)} name a
              category. Among those that do, these tags are used by the most
              repositories.
            </p>
            <DataTable
              caption="Most used tags"
              head={["Tag", "Repositories", "Skills"]}
              rows={report.tags.map((tag) => ({
                key: tag.tag,
                name: (
                  <Link
                    className="transition hover:text-primary"
                    href={`/tags/${encodeURIComponent(tag.tag)}`}
                  >
                    {tag.tag}
                  </Link>
                ),
                first: count(tag.repos),
                second: count(tag.skills),
              }))}
            />
            <Scope
              counts={
                <>
                  Tags and category as written under <code>metadata.tags</code>{" "}
                  and <code>metadata.category</code> in the frontmatter of a
                  SKILL.md. Tags that differ only in letter case are one tag.
                  The list is ordered by repositories, so one large repository
                  cannot lift a tag.
                </>
              }
              limits={
                <>
                  The list describes only the skills that declare tags. A tag or
                  category written anywhere else in the file is not read.
                </>
              }
            />
          </Section>

          {halfway && lastMonth ? (
            <Section
              number={8}
              title={`Half of the skills listed today were first seen by ${monthLabel(halfway.month)}`}
            >
              <Bars
                caption="Listed skills by the month they were first seen"
                rows={months.map((month) => ({
                  key: month.month,
                  label:
                    month === lastMonth
                      ? `${monthLabel(month.month)} (so far)`
                      : monthLabel(month.month),
                  value: month.skills,
                  note: `${count(month.total)} in all`,
                }))}
              />
              <Scope
                counts={
                  <>
                    The month, in UTC, in which this directory first stored a
                    skill that it still lists, with the running total after it.
                  </>
                }
                limits={
                  <>
                    It is when the skill was found, not when it was written, so
                    the months follow when and how widely the crawler ran.
                    Skills that were listed and later removed are not counted.
                  </>
                }
              />
            </Section>
          ) : null}

          <section className="mt-14 rounded-2xl border border-border/40 bg-card/50 p-5 sm:mt-16 sm:p-6">
            <h2 className="text-lg font-semibold text-foreground">
              Where the data comes from
            </h2>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              {siteConfig.site.name} reads public GitHub repositories and lists
              the SKILL.md files it finds. It covers the repositories it knows
              of, not all of GitHub. The figures on this page are computed from
              that database at most once a day and may be quoted with a link to
              this page. The same data is open to{" "}
              <Link className={LINK} href="/skills">
                browse
              </Link>
              , by{" "}
              <Link className={LINK} href="/repos">
                repository
              </Link>{" "}
              or through the{" "}
              <Link className={LINK} href="/agents">
                API
              </Link>
              .
            </p>
          </section>
        </article>
      </main>

      <SiteFooter />
    </div>
  );
}
