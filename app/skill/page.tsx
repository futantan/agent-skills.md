import { IntentLink } from "@/components/intent-link";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { JsonLd } from "@/components/json-ld";
import { PaginationNav } from "@/components/pagination-nav";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { hubMetadata } from "@/lib/page-metadata";
import { fetchSkillNamesPage } from "@/lib/skill-name-queries";
import {
  NAME_PAGE_MIN_REPOSITORIES,
  SKILL_NAMES_PAGE_SIZE,
  SKILL_NAMES_PATH,
  skillNamePath,
  skillNamesPath,
} from "@/lib/skill-names";
import { parseHubPage } from "@/lib/skill-seo";
import { itemListJsonLd } from "@/lib/structured-data";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

// The list reads the database, which the production build cannot reach.
export const dynamic = "force-dynamic";

type SkillNamesPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const DESCRIPTION =
  "Agent skill names that five or more GitHub repositories publish, ranked by how many carry them. Each has its most starred source, install command and versions.";

const number = (value: number) => value.toLocaleString("en-US");

const TEXT_LINK =
  "font-semibold text-foreground underline decoration-brand/50 underline-offset-4 transition-colors hover:text-brand";

export async function generateMetadata({
  searchParams,
}: SkillNamesPageProps): Promise<Metadata> {
  return hubMetadata({
    title: "Agent Skill Names Shared Across Repositories",
    description: DESCRIPTION,
    page: parseHubPage((await searchParams).page),
    buildPath: skillNamesPath,
  });
}

export default async function SkillNamesPage({
  searchParams,
}: SkillNamesPageProps) {
  const page = parseHubPage((await searchParams).page);
  if (!page) {
    notFound();
  }

  const { names, total, totalPages } = await fetchSkillNamesPage(page);
  if (names.length === 0) {
    notFound();
  }
  const firstRank = (page - 1) * SKILL_NAMES_PAGE_SIZE + 1;

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <SiteHeader />

      <main className="flex-1">
        <div className="mx-auto container px-4 py-6 sm:px-6 sm:py-8">
          <Breadcrumbs
            items={[{ name: "skill names", path: SKILL_NAMES_PATH }]}
          />
          <JsonLd
            data={itemListJsonLd(
              names.map(({ slug }) => ({
                name: slug,
                path: skillNamePath(slug),
              })),
              firstRank
            )}
          />

          <div className="grid gap-x-10 gap-y-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-end">
            <div>
              <h1 className="font-display text-[2.5rem] leading-none font-semibold tracking-[-0.035em] text-balance text-foreground sm:text-6xl">
                Skill names shared across repositories
              </h1>
              <p className="mt-4 text-sm text-muted-foreground sm:text-[15px]">
                Skill names · {number(total)} listed
              </p>
            </div>
            <p className="max-w-[68ch] text-base leading-7 text-foreground/80">
              Popular skills are republished under their own name: the same name
              turns up in many repositories, often with changes. This list has
              every name that at least {NAME_PAGE_MIN_REPOSITORIES} repositories
              carry, the most carried first. A name&apos;s page shows its most
              starred source, the install command, the versions in circulation
              and the repositories that hold them.
            </p>
          </div>

          {/* Plain links and text, like the skills hub: a page lists 100. */}
          <ol className="mt-10 border-b border-line" start={firstRank}>
            {names.map((entry, index) => (
              <li key={entry.slug}>
                <IntentLink
                  className="ledger-row md:grid-cols-[2.25rem_minmax(0,17rem)_minmax(0,1fr)_11rem]"
                  href={skillNamePath(entry.slug)}
                >
                  <span className="ledger-rank">{firstRank + index}</span>
                  <span className="min-w-0">
                    <span className="ledger-name">{entry.slug}</span>
                    <span className="ledger-source">
                      {`${entry.primaryRepoId} · ★ ${number(entry.stars)}`}
                    </span>
                  </span>
                  <span className="ledger-text">{entry.description}</span>
                  <span className="ledger-count">
                    <b>{number(entry.repositories)}</b>{" "}
                    <span className="max-md:sr-only">repositories</span>
                    {/* Against the most carried name on this page. */}
                    <span aria-hidden="true" className="ledger-bar">
                      <i
                        style={{
                          width: `${Math.round((entry.repositories / names[0].repositories) * 100)}%`,
                        }}
                      />
                    </span>
                  </span>
                </IntentLink>
              </li>
            ))}
          </ol>

          <PaginationNav
            buildHref={skillNamesPath}
            currentPage={page}
            totalItems={total}
            totalPages={totalPages}
          />

          <p className="mt-10 text-sm leading-6 text-muted-foreground">
            Looking for one copy in particular?{" "}
            <Link className={TEXT_LINK} href="/skills">
              Browse every skill
            </Link>{" "}
            ranked by stars, or{" "}
            <Link className={TEXT_LINK} href="/repos">
              browse by repository
            </Link>
            .
          </p>
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
