import { Breadcrumbs } from "@/components/breadcrumbs";
import { CarbonAdInCard } from "@/components/carbon-ad";
import { CodeBlockCommand } from "@/components/code-block-command";
import { JsonLd } from "@/components/json-ld";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { NOINDEX, pageMetadata } from "@/lib/page-metadata";
import { siteConfig } from "@/lib/site-config";
import {
  fetchSkillNamePage,
  type SkillNamePage,
} from "@/lib/skill-name-queries";
import {
  isSkillNameSlug,
  SKILL_NAMES_PATH,
  skillNameDescription,
  skillNameFaq,
  skillNamePath,
  skillNameSlug,
  skillNameTitle,
  titleWithSiteName,
  versionText,
} from "@/lib/skill-names";
import {
  buildInstallCommands,
  metaDescription,
  repoPath,
  skillGithubUrl,
  skillPath,
} from "@/lib/skill-seo";
import { faqJsonLd } from "@/lib/structured-data";
import { Copy, GitBranch, Github, Star } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";

// The page reads the database, which the production build cannot reach.
export const dynamic = "force-dynamic";

type SkillNamePageProps = {
  params: Promise<{ name: string }>;
};

const number = (value: number) => value.toLocaleString("en-US");

const repositoriesLabel = (count: number) =>
  `${number(count)} ${count === 1 ? "repository" : "repositories"}`;
const versionsLabel = (count: number) =>
  `${number(count)} ${count === 1 ? "version" : "versions"}`;

const TEXT_LINK =
  "font-semibold text-foreground underline decoration-primary/40 underline-offset-4 transition hover:text-primary";
const FACT_PILL =
  "inline-flex items-center gap-1.5 rounded-full border border-border/50 bg-background/60 px-2.5 py-1 text-xs text-muted-foreground";
const SECTION_HEADING = "text-lg font-semibold text-foreground sm:text-xl";
const SECTION_INTRO = "mt-2 max-w-3xl text-sm leading-6 text-muted-foreground";

// Below md each row is a card and the cells carry their own labels.
const CELL = "block md:table-cell md:px-4 md:py-3.5 md:align-top";
const STAT_CELL = `${CELL} max-md:mt-2.5 max-md:mr-4 max-md:inline-block max-md:text-xs md:text-right md:whitespace-nowrap md:tabular-nums`;
const HEAD_CELL =
  "px-4 py-3 text-left font-mono text-[11px] font-medium uppercase tracking-[0.18em] text-muted-foreground";
const MOBILE_LABEL = "text-muted-foreground md:hidden";

// A name page's address is lower case; null for a segment that names none.
async function loadPage({ params }: SkillNamePageProps) {
  const name = decodeURIComponent((await params).name);
  const slug = skillNameSlug(name);
  const page = isSkillNameSlug(slug) ? await fetchSkillNamePage(slug) : null;
  return page ? { page, isLowerCase: name === slug } : null;
}

function summaryOf({
  slug,
  primary,
  repositoryCount,
  versionCount,
  largestVersion,
  unidentified,
}: SkillNamePage) {
  return {
    slug,
    name: primary.name,
    description: primary.description,
    repoId: primary.repoId,
    githubUrl: skillGithubUrl(primary.repoId, primary.bodyPath),
    stars: primary.stars,
    repositories: repositoryCount,
    versions: versionCount,
    largestVersion,
    unidentified,
    installCommand: buildInstallCommands(primary.repoId, primary.name).npm,
  };
}

export async function generateMetadata(
  props: SkillNamePageProps
): Promise<Metadata> {
  const loaded = await loadPage(props);
  if (!loaded) {
    return { title: "Skill name not found", robots: NOINDEX };
  }
  const { page } = loaded;
  const path = skillNamePath(page.slug);
  const title = skillNameTitle(page.slug, page.repositoryCount);
  return {
    ...pageMetadata({
      title,
      description: skillNameDescription(summaryOf(page)),
      path,
    }),
    // The root layout's template would add the site name to a title that has
    // no room for it.
    title: { absolute: titleWithSiteName(title, siteConfig.site.name) },
    alternates: { canonical: path },
  };
}

export default async function SkillNamePage(props: SkillNamePageProps) {
  const loaded = await loadPage(props);
  if (!loaded) {
    notFound();
  }
  const { page, isLowerCase } = loaded;
  const path = skillNamePath(page.slug);
  if (!isLowerCase) {
    permanentRedirect(path);
  }

  const {
    slug,
    primary,
    repositoryCount,
    versionCount,
    unidentified,
    versions,
    repositories,
    related,
  } = page;
  const summary = summaryOf(page);
  const faq = skillNameFaq(summary);
  const installCommands = buildInstallCommands(primary.repoId, primary.name);
  const description = versionText(primary.description)
    ? metaDescription(primary.description)
    : null;
  const hiddenVersions = versionCount - versions.length;
  const hiddenRepositories = repositoryCount - repositories.length;

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <SiteHeader />

      <main className="mx-auto container flex-1 px-4 py-8 sm:px-6 sm:py-14">
        <Breadcrumbs
          items={[
            { name: "skill names", path: SKILL_NAMES_PATH },
            { name: slug, path },
          ]}
        />
        <JsonLd data={faqJsonLd(faq)} />

        <div className="relative overflow-hidden rounded-2xl border border-border/40 bg-card/60 p-5 shadow-xl shadow-primary/5 sm:p-10">
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(100%_100%_at_0%_0%,rgba(56,189,248,0.12),transparent_55%)]" />
          <div className="relative grid gap-8 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-center">
            <div className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-muted-foreground sm:text-xs sm:tracking-[0.25em]">
                Agent skill name · in {repositoriesLabel(repositoryCount)}
              </p>
              <h1 className="mt-3 text-3xl font-semibold tracking-tight wrap-break-word text-foreground sm:text-[2.75rem] sm:leading-[1.1]">
                {slug} <span className="text-muted-foreground">skill</span>
              </h1>
              <p className="mt-4 max-w-3xl text-sm leading-6 text-muted-foreground sm:text-base sm:leading-7">
                {description ??
                  `${repositoriesLabel(repositoryCount)} publish a skill named ${slug}.`}
              </p>

              <div className="mt-5 flex flex-wrap items-center gap-2">
                <a
                  className={`${FACT_PILL} min-w-0 font-mono break-all transition-colors hover:text-primary`}
                  href={repoPath(primary.repoId)}
                >
                  <Github className="h-3.5 w-3.5 shrink-0" />
                  {primary.repoId}
                </a>
                <span className={FACT_PILL}>
                  <Star className="h-3.5 w-3.5" />
                  {number(primary.stars)}
                </span>
                <a
                  className={`${FACT_PILL} transition-colors hover:text-primary`}
                  href="#repositories"
                >
                  <Copy className="h-3.5 w-3.5" />
                  {repositoriesLabel(repositoryCount)}
                </a>
                <a
                  className={`${FACT_PILL} transition-colors hover:text-primary`}
                  href="#versions"
                >
                  <GitBranch className="h-3.5 w-3.5" />
                  {versionsLabel(versionCount)}
                </a>
              </div>

              <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3 text-sm">
                <a
                  className="inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2 font-semibold text-primary-foreground transition hover:bg-primary/90"
                  href={skillPath(primary.id)}
                >
                  Read the full SKILL.md
                  <span aria-hidden="true">→</span>
                </a>
                <a
                  className={TEXT_LINK}
                  href={summary.githubUrl}
                  rel="noopener noreferrer"
                  target="_blank"
                >
                  GitHub source
                </a>
              </div>
            </div>
            <div className="min-h-32">
              <CarbonAdInCard />
            </div>
          </div>
        </div>

        <section aria-labelledby="install" className="pt-10 sm:pt-12">
          <h2 className={SECTION_HEADING} id="install">
            Install {slug}
          </h2>
          <p className={SECTION_INTRO}>
            This installs the copy from{" "}
            <a className={TEXT_LINK} href={repoPath(primary.repoId)}>
              {primary.repoId}
            </a>
            , the most starred repository that publishes {slug} with a full page
            here. A skill is a SKILL.md file, so it works in Claude Code and in
            other agents that load skills.
          </p>
          <div className="mt-4">
            <CodeBlockCommand
              __bun__={installCommands.bun}
              __npm__={installCommands.npm}
              __pnpm__={installCommands.pnpm}
              __yarn__={installCommands.yarn}
            />
          </div>
        </section>

        <section
          aria-labelledby="versions"
          className="scroll-mt-24 pt-10 sm:pt-12"
        >
          <h2 className={SECTION_HEADING} id="versions">
            Versions of {slug}
          </h2>
          <p className={SECTION_INTRO}>
            {repositoriesLabel(repositoryCount)} carry a skill named {slug}, in{" "}
            {versionsLabel(versionCount)}. Two copies are the same version when
            one is marked as a copy of the other or their descriptions read the
            same.
            {hiddenVersions > 0
              ? ` The table shows the ${versions.length} versions most repositories carry.`
              : ""}
          </p>

          <table className="mt-6 block w-full text-sm md:table md:overflow-hidden md:rounded-2xl md:border md:border-border/40 md:bg-card/50">
            <thead className="hidden border-b border-border/40 bg-muted/30 md:table-header-group">
              <tr>
                <th className={`${HEAD_CELL} w-12`} scope="col">
                  #
                </th>
                <th className={HEAD_CELL} scope="col">
                  What it says it does
                </th>
                <th className={HEAD_CELL} scope="col">
                  Best repository
                </th>
                <th className={`${HEAD_CELL} text-right`} scope="col">
                  Stars
                </th>
                <th className={`${HEAD_CELL} text-right`} scope="col">
                  Repositories
                </th>
                <th className={`${HEAD_CELL} text-right`} scope="col">
                  SKILL.md
                </th>
              </tr>
            </thead>
            <tbody className="block space-y-3 md:table-row-group md:space-y-0 md:divide-y md:divide-border/40">
              {versions.map((version, index) => (
                <tr
                  key={version.skillId}
                  className="relative block rounded-2xl border border-border/40 bg-card/50 py-4 pr-4 pl-12 transition-colors md:table-row md:rounded-none md:border-0 md:bg-transparent md:p-0 md:hover:bg-muted/30"
                >
                  <td
                    className={`${CELL} font-mono text-xs text-muted-foreground max-md:absolute max-md:top-[1.15rem] max-md:left-4 md:pt-4`}
                  >
                    {String(index + 1).padStart(2, "0")}
                  </td>
                  <th
                    className={`${CELL} text-left leading-6 font-normal md:max-w-md ${
                      version.description
                        ? "text-foreground"
                        : "text-muted-foreground"
                    }`}
                    scope="row"
                  >
                    {version.description ||
                      "Its description could not be read."}
                  </th>
                  <td className={`${CELL} max-md:mt-2`}>
                    <a
                      className="font-mono text-xs break-all text-muted-foreground underline-offset-4 transition-colors hover:text-primary hover:underline"
                      href={skillPath(version.skillId)}
                    >
                      {version.repoId}
                    </a>
                  </td>
                  <td className={STAT_CELL}>
                    <span aria-hidden="true" className={MOBILE_LABEL}>
                      ★{" "}
                    </span>
                    {number(version.stars)}
                  </td>
                  <td className={STAT_CELL}>
                    {number(version.repositories)}
                    <span className={MOBILE_LABEL}>
                      {version.repositories === 1
                        ? " repository"
                        : " repositories"}
                    </span>
                    {/* The version's share of every repository with the name. */}
                    <span
                      aria-hidden="true"
                      className="mt-1.5 ml-auto block h-1 w-20 overflow-hidden rounded-full bg-border/50 max-md:hidden"
                    >
                      <span
                        className="block h-full rounded-full bg-primary/70"
                        style={{
                          width: `${Math.max(4, (version.repositories / repositoryCount) * 100)}%`,
                        }}
                      />
                    </span>
                  </td>
                  <td className={STAT_CELL}>
                    {version.words === null ? (
                      <span className="text-muted-foreground">
                        <span className="max-md:hidden">Not stored</span>
                        <span className="md:hidden">SKILL.md not stored</span>
                      </span>
                    ) : (
                      <>
                        {number(version.words)}
                        <span className="text-muted-foreground"> words</span>
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <p className="mt-4 max-w-3xl text-xs leading-5 text-muted-foreground">
            The best repository of a version is the one whose copy has a full
            page here, otherwise the most starred. Stars count for the whole
            repository, not for one skill. SKILL.md size is the word count of
            the file we store.
            {hiddenVersions > 0
              ? ` ${versionsLabel(hiddenVersions)} carried by fewer repositories ${hiddenVersions === 1 ? "is" : "are"} not shown.`
              : ""}
            {unidentified > 0
              ? ` ${repositoriesLabel(unidentified)} ${unidentified === 1 ? "has" : "have"} a copy whose description we could not read, so ${unidentified === 1 ? "it is" : "they are"} not counted as a version.`
              : ""}
          </p>
        </section>

        <section
          aria-labelledby="repositories"
          className="scroll-mt-24 pt-10 sm:pt-12"
        >
          <h2 className={SECTION_HEADING} id="repositories">
            Repositories that carry {slug}
          </h2>
          <p className={SECTION_INTRO}>
            {hiddenRepositories > 0
              ? `The ${repositories.length} most starred of ${repositoriesLabel(repositoryCount)}.`
              : `All ${repositoriesLabel(repositoryCount)}, most starred first.`}{" "}
            Each links to the repository&apos;s page here, which lists its
            skills.
          </p>
          <ul className="mt-4 flex flex-wrap gap-2">
            {repositories.map((repository) => (
              <li key={repository.id} className="min-w-0">
                <a
                  className="inline-flex items-center gap-2 rounded-full border border-border/50 bg-card/50 px-3 py-1.5 font-mono text-xs break-all text-foreground transition hover:border-primary/50 hover:text-primary"
                  href={repoPath(repository.id)}
                >
                  {repository.id}
                  <span className="shrink-0 text-muted-foreground">
                    ★ {number(repository.stars)}
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </section>

        {related.length > 0 ? (
          <section aria-labelledby="related" className="pt-10 sm:pt-12">
            <h2 className={SECTION_HEADING} id="related">
              Related skill names
            </h2>
            <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {related.map((other) => (
                <li key={other.slug} className="min-w-0">
                  <a
                    className="group flex h-full items-baseline justify-between gap-4 rounded-2xl border border-border/40 bg-card/50 px-4 py-3 transition hover:border-border hover:bg-card"
                    href={skillNamePath(other.slug)}
                  >
                    <span className="min-w-0 font-semibold wrap-break-word text-foreground group-hover:text-primary">
                      {other.slug}
                    </span>
                    <span className="shrink-0 font-mono text-xs text-muted-foreground">
                      {repositoriesLabel(other.repositories)}
                    </span>
                  </a>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        <section aria-labelledby="faq" className="pt-10 sm:pt-12">
          <h2 className={SECTION_HEADING} id="faq">
            Questions about {slug}
          </h2>
          <dl className="mt-4 divide-y divide-border/40 rounded-2xl border border-border/40 bg-card/50">
            {faq.map(({ question, answer, link }) => (
              <div
                key={question}
                className="grid grid-cols-1 gap-2 px-4 py-4 sm:px-6 sm:py-5 md:grid-cols-[minmax(0,18rem)_minmax(0,1fr)] md:gap-8"
              >
                <dt className="font-semibold wrap-break-word text-foreground">
                  {question}
                </dt>
                <dd className="text-sm leading-6 wrap-break-word text-muted-foreground">
                  {answer}
                  {link ? (
                    <>
                      {" "}
                      <a
                        className={TEXT_LINK}
                        href={link.href}
                        rel="noopener noreferrer"
                        target="_blank"
                      >
                        {link.label}
                      </a>
                    </>
                  ) : null}
                </dd>
              </div>
            ))}
          </dl>
          <p className="mt-6 text-sm leading-6 text-muted-foreground">
            See{" "}
            <a className={TEXT_LINK} href={SKILL_NAMES_PATH}>
              every skill name
            </a>{" "}
            that several repositories publish, or{" "}
            <Link className={TEXT_LINK} href="/skills">
              browse every skill
            </Link>{" "}
            ranked by stars.
          </p>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
