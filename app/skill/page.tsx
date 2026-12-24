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
  "font-semibold text-foreground underline decoration-primary/40 underline-offset-4 transition hover:text-primary";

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

      <main className="relative flex-1">
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <div className="absolute inset-x-0 top-0 h-72 bg-[radial-gradient(circle_at_top,rgba(56,189,248,0.16),transparent_65%)]" />
        </div>

        <div className="relative mx-auto container px-4 py-8 sm:px-6 sm:py-14">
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

          <div className="max-w-3xl">
            <p className="font-mono text-xs uppercase tracking-[0.3em] text-muted-foreground">
              Skill names · {number(total)} listed
            </p>
            <h1 className="mt-4 text-3xl font-semibold tracking-tight text-balance text-foreground sm:text-5xl">
              Skill names shared across repositories
            </h1>
            <p className="mt-4 text-sm leading-6 text-muted-foreground sm:text-base sm:leading-7">
              Popular skills are republished under their own name: the same name
              turns up in many repositories, often with changes. This list has
              every name that at least {NAME_PAGE_MIN_REPOSITORIES} repositories
              carry, the most carried first. A name&apos;s page shows its most
              starred source, the install command, the versions in circulation
              and the repositories that hold them.
            </p>
          </div>

          {/* Plain links and text, like the skills hub: a page lists 100. */}
          <ol className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {names.map((entry, index) => (
              <li key={entry.slug} className="min-w-0">
                <a
                  className="group flex h-full flex-col rounded-2xl border border-border/40 bg-card/50 p-4 transition hover:border-border hover:bg-card"
                  href={skillNamePath(entry.slug)}
                >
                  <span className="flex items-baseline justify-between gap-4 font-mono text-xs text-muted-foreground">
                    <span>{String(firstRank + index).padStart(2, "0")}</span>
                    <span>{number(entry.repositories)} repositories</span>
                  </span>
                  <span className="mt-2 block font-semibold wrap-break-word text-foreground group-hover:text-primary">
                    {entry.slug}
                  </span>
                  {entry.description ? (
                    <span className="mt-1 line-clamp-2 text-sm leading-6 text-muted-foreground">
                      {entry.description}
                    </span>
                  ) : null}
                  <span className="mt-auto block pt-3">
                    <span className="block truncate border-t border-border/40 pt-3 font-mono text-xs text-muted-foreground">
                      {entry.primaryRepoId} · ★ {number(entry.stars)}
                    </span>
                  </span>
                </a>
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
