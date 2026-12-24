import { IntentLink } from "@/components/intent-link";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { CarbonAdSlot } from "@/components/carbon-ad";
import { CodeBlockCommand } from "@/components/code-block-command";
import { JsonLd } from "@/components/json-ld";
import {
  RepositorySquares,
  versionColor,
} from "@/components/repository-squares";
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
  repoPath,
  skillGithubUrl,
  skillPath,
  summarize,
} from "@/lib/skill-seo";
import { faqJsonLd } from "@/lib/structured-data";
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
  "font-semibold text-foreground underline decoration-brand/50 underline-offset-4 transition-colors hover:text-brand";
const SECTION_HEADING =
  "font-display text-2xl font-semibold tracking-tight wrap-anywhere text-foreground";
const SECTION_INTRO = "mt-2 max-w-3xl text-sm leading-6 text-muted-foreground";

// More of the description than a search result shows, short of the longest.
const DESCRIPTION_LENGTH = 600;

// Below md each row is a card and the cells carry their own labels.
const CELL = "block md:table-cell md:px-4 md:py-3.5 md:align-top";
const STAT_CELL = `${CELL} max-md:mt-2.5 max-md:mr-4 max-md:inline-block max-md:text-xs md:text-right md:whitespace-nowrap md:tabular-nums`;
const HEAD_CELL =
  "px-4 py-3 text-left text-[13px] font-medium text-muted-foreground";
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
  const description = summarize(
    versionText(primary.description),
    DESCRIPTION_LENGTH
  );
  const largestShare = versions[0]?.repositories ?? 0;
  const squaresCaption =
    versionCount > 1
      ? `Each square is a repository, colored by the version it carries. ${number(largestShare)} of ${number(repositoryCount)} carry the most common one.`
      : "Each square is a repository that carries this name.";
  const hiddenVersions = versionCount - versions.length;
  // Why some squares have no version color.
  const greyReasons = [
    hiddenVersions > 0 ? "a version the table below leaves out" : null,
    unidentified > 0 ? "a description we could not read" : null,
  ].filter(Boolean);
  const hiddenRepositories = repositoryCount - repositories.length;

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <SiteHeader />

      <main className="mx-auto container flex-1 px-4 py-6 sm:px-6 sm:py-8">
        <Breadcrumbs
          items={[
            { name: "skill names", path: SKILL_NAMES_PATH },
            { name: slug, path },
          ]}
        />
        <JsonLd data={faqJsonLd(faq)} />

        {/* One column below lg: both wrappers dissolve so the ad follows the
            install command. */}
        <div className="flex flex-col gap-10 lg:grid lg:grid-cols-[minmax(0,1fr)_23.5rem]">
          <div className="min-w-0 max-lg:order-1">
            <h1 className="font-display text-[2.5rem] leading-none font-semibold tracking-[-0.035em] wrap-anywhere text-foreground sm:text-6xl">
              {slug} <span className="text-brand">skill</span>
            </h1>
            <p className="mt-3 text-sm text-muted-foreground sm:text-[15px]">
              Agent skill name · in {repositoriesLabel(repositoryCount)}
            </p>
            {/* Our own answer first; the description is the publisher's. */}
            <p className="mt-5 max-w-[68ch] text-base leading-7 wrap-anywhere text-foreground/80 sm:text-[17px]">
              {slug} is an agent skill that {repositoriesLabel(repositoryCount)}{" "}
              on GitHub publish
              {versionCount > 1 ? `, in ${versionsLabel(versionCount)}` : ""}.
              The most starred one with a full page here is{" "}
              <IntentLink className={TEXT_LINK} href={repoPath(primary.repoId)}>
                {primary.repoId}
              </IntentLink>
              {primary.stars > 0
                ? ` (${number(primary.stars)} ${primary.stars === 1 ? "star" : "stars"})`
                : ""}
              , and the command below installs its copy. A skill is a SKILL.md
              file, so it works in Claude Code and in other agents that load
              skills.
            </p>
            {description ? (
              <p className="mt-4 max-w-[68ch] text-base leading-7 wrap-break-word text-foreground/80 sm:text-[17px]">
                {description}
              </p>
            ) : null}

            <section aria-labelledby="install" className="mt-8">
              <h2
                className="font-display text-lg font-semibold tracking-tight wrap-anywhere text-foreground"
                id="install"
              >
                Install {slug}
              </h2>
              <div className="mt-3">
                <CodeBlockCommand
                  __bun__={installCommands.bun}
                  __npm__={installCommands.npm}
                  __pnpm__={installCommands.pnpm}
                  __yarn__={installCommands.yarn}
                />
              </div>
              <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-3 text-sm">
                <IntentLink
                  className="inline-flex h-10 items-center gap-2 rounded-lg bg-brand px-4 font-semibold text-white transition-colors hover:bg-brand/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                  href={skillPath(primary.id)}
                >
                  Read the full SKILL.md
                  <span aria-hidden="true">→</span>
                </IntentLink>
                <a
                  className={TEXT_LINK}
                  href={summary.githubUrl}
                  rel="noopener noreferrer"
                  target="_blank"
                >
                  GitHub source
                </a>
              </div>
            </section>
          </div>

          <aside className="contents lg:flex lg:flex-col lg:gap-8">
            <CarbonAdSlot className="max-lg:order-2 max-sm:-mx-4 max-sm:w-auto" />
            <div className="border-t border-line pt-5 max-lg:order-3">
              <dl className="grid grid-cols-3 gap-4">
                <Figure
                  href="#repositories"
                  label={repositoryCount === 1 ? "repository" : "repositories"}
                  value={number(repositoryCount)}
                />
                <Figure
                  href="#versions"
                  label={versionCount === 1 ? "version" : "versions"}
                  value={number(versionCount)}
                />
                <Figure label="source stars" value={number(primary.stars)} />
              </dl>
              <RepositorySquares
                className="mt-5"
                counts={versions.map(({ repositories }) => repositories)}
                total={repositoryCount}
              />
              <p className="mt-3 text-[13px] leading-5 text-muted-foreground">
                {squaresCaption}
                {versionCount > 1 && greyReasons.length > 0
                  ? ` Grey ones have ${greyReasons.join(" or ")}.`
                  : ""}
              </p>
            </div>
          </aside>
        </div>

        <section aria-labelledby="versions" className="scroll-mt-24 pt-14">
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

          <table className="mt-6 block w-full text-sm md:table md:overflow-hidden md:rounded-xl md:border md:border-line md:bg-card">
            <thead className="hidden border-b border-line md:table-header-group">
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
            <tbody className="block space-y-3 md:table-row-group md:space-y-0 md:divide-y md:divide-line">
              {versions.map((version, index) => (
                <tr
                  key={version.skillId}
                  className="relative block rounded-xl border border-line bg-card py-4 pr-4 pl-12 transition-colors md:table-row md:rounded-none md:border-0 md:bg-transparent md:p-0 md:hover:bg-foreground/3"
                >
                  <td
                    className={`${CELL} font-mono text-xs text-muted-foreground max-md:absolute max-md:top-[1.15rem] max-md:left-4 md:pt-4`}
                  >
                    {index + 1}
                    {/* The version's color among the squares. */}
                    <span
                      aria-hidden="true"
                      className={`mt-1.5 block size-3 rounded-[3px] ${versionColor(index).background}`}
                    />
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
                    <IntentLink
                      className="text-sm font-semibold break-all text-foreground underline-offset-4 transition-colors hover:text-brand hover:underline"
                      href={skillPath(version.skillId)}
                    >
                      {version.repoId}
                    </IntentLink>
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
                      className="mt-1.5 ml-auto block h-1 w-20 overflow-hidden rounded-full bg-foreground/8 max-md:hidden"
                    >
                      <span
                        className="block h-full rounded-full bg-primary"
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

        <section aria-labelledby="repositories" className="scroll-mt-24 pt-14">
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
          <ul className="mt-5 grid border-b border-line sm:grid-cols-2 sm:gap-x-10 lg:grid-cols-3">
            {repositories.map((repository) => (
              <li key={repository.id} className="min-w-0 border-t border-line">
                <IntentLink
                  className="group flex items-baseline justify-between gap-4 py-2.5 text-sm focus-visible:outline-2 focus-visible:outline-brand"
                  href={repoPath(repository.id)}
                >
                  <span className="min-w-0 truncate font-medium text-foreground group-hover:text-brand">
                    {repository.id}
                  </span>
                  <span className="shrink-0 text-[13px] text-muted-foreground tabular-nums">
                    {`★ ${number(repository.stars)}`}
                  </span>
                </IntentLink>
              </li>
            ))}
          </ul>
        </section>

        {related.length > 0 ? (
          <section aria-labelledby="related" className="pt-14">
            <h2 className={SECTION_HEADING} id="related">
              Related skill names
            </h2>
            <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {related.map((other) => (
                <li key={other.slug} className="min-w-0">
                  <IntentLink
                    className="group flex h-full items-baseline justify-between gap-4 rounded-xl border border-line bg-card px-4 py-3.5 transition-colors hover:border-brand"
                    href={skillNamePath(other.slug)}
                  >
                    <span className="min-w-0 font-display text-lg font-semibold tracking-tight wrap-anywhere text-foreground group-hover:text-brand">
                      {other.slug}
                    </span>
                    <span className="shrink-0 text-[13px] text-muted-foreground">
                      {repositoriesLabel(other.repositories)}
                    </span>
                  </IntentLink>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        <section aria-labelledby="faq" className="pt-14">
          <h2 className={SECTION_HEADING} id="faq">
            Questions about {slug}
          </h2>
          <dl className="mt-4 divide-y divide-line border-y border-line">
            {faq.map(({ question, answer, link }) => (
              <div
                key={question}
                className="grid grid-cols-1 gap-2 py-5 md:grid-cols-[minmax(0,18rem)_minmax(0,1fr)] md:gap-8"
              >
                <dt className="font-display text-lg leading-6 font-semibold tracking-tight wrap-anywhere text-foreground">
                  {question}
                </dt>
                <dd className="max-w-[72ch] text-[15px] leading-7 wrap-anywhere text-foreground/75">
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
            <IntentLink className={TEXT_LINK} href={SKILL_NAMES_PATH}>
              every skill name
            </IntentLink>{" "}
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

function Figure({
  value,
  label,
  href,
}: {
  value: string;
  label: string;
  href?: string;
}) {
  return (
    <div className="flex flex-col-reverse">
      <dt className="text-[13px] text-muted-foreground">
        {href ? (
          <a
            className="underline decoration-line underline-offset-4 transition-colors hover:text-brand"
            href={href}
          >
            {label}
          </a>
        ) : (
          label
        )}
      </dt>
      <dd className="font-display text-[1.75rem] leading-9 font-semibold tracking-tight text-foreground tabular-nums">
        {value}
      </dd>
    </div>
  );
}
