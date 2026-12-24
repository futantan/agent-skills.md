import { JsonLd } from "@/components/json-ld";
import { FaqSection } from "@/components/faq-section";
import { LogoCarouselSection } from "@/components/logo-carousel-section";
import { RepoCard } from "@/components/repo-card";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { SkillsExplorer } from "@/components/skills-explorer";
import { client } from "@/lib/api/orpc";
import { fetchIndexableRepos } from "@/lib/browse-queries";
import {
  collectionPath,
  COLLECTIONS,
  COLLECTIONS_PATH,
} from "@/lib/collections";
import { guidePath } from "@/lib/guides";
import { NOINDEX, pageMetadata } from "@/lib/page-metadata";
import { siteConfig } from "@/lib/site-config";
import { fetchSkillNameIndex } from "@/lib/skill-name-queries";
import { SKILL_NAMES_PATH, skillNamePath } from "@/lib/skill-names";
import { websiteJsonLd } from "@/lib/structured-data";
import { DEFAULT_PAGE_SIZE } from "@/lib/skills-pagination";
import type { Metadata } from "next";
import Link from "next/link";

const TOP_REPOS = 6;
const TOP_SKILL_NAMES = 12;
const TEXT_LINK =
  "font-semibold text-foreground underline decoration-primary/40 underline-offset-4 transition hover:text-primary";

const TITLE = "Agent Skills and Claude Skills Directory";
const DESCRIPTION =
  "Search agent skills and Claude skills for Claude Code, Codex, Cursor and other AI agents. Read each SKILL.md in full and install it with one command.";

type SearchParams = Record<string, string | string[] | undefined>;
type HomeProps = {
  searchParams?: Promise<SearchParams>;
};

// A search or a later page repeats skills that have pages of their own, so
// only the bare home page is indexed.
export async function generateMetadata({
  searchParams,
}: HomeProps): Promise<Metadata> {
  const { q, page } = (await searchParams) ?? {};
  const isVariant = q !== undefined || page !== undefined;
  return {
    ...pageMetadata({ title: TITLE, description: DESCRIPTION, path: "/" }),
    // The root layout's template only reaches the segments below this one.
    title: { absolute: `${TITLE} | ${siteConfig.site.name}` },
    ...(isVariant ? { robots: NOINDEX } : { alternates: { canonical: "/" } }),
  };
}

export default async function Home({ searchParams }: HomeProps) {
  const resolvedSearchParams = await searchParams;
  const query =
    typeof resolvedSearchParams?.q === "string"
      ? resolvedSearchParams.q.trim()
      : "";
  const pageParam =
    typeof resolvedSearchParams?.page === "string"
      ? resolvedSearchParams.page
      : "";
  const parsedPage = Number.parseInt(pageParam, 10);
  const page = Number.isFinite(parsedPage) && parsedPage > 0 ? parsedPage : 1;

  const [skillsPage, repos, skillNames] = await Promise.all([
    client.skills.search({
      query: query.trim() || undefined,
      page,
      pageSize: DEFAULT_PAGE_SIZE,
    }),
    fetchIndexableRepos(),
    fetchSkillNameIndex(),
  ]);
  const topRepos = repos.slice(0, TOP_REPOS);
  const topSkillNames = skillNames.slice(0, TOP_SKILL_NAMES);

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <SiteHeader />
      <JsonLd data={websiteJsonLd()} />

      <div className="flex-1">
        <div className="relative -mt-14 pt-14">
          <div className="pointer-events-none absolute inset-0 overflow-hidden">
            <div className="absolute inset-0 bg-[radial-gradient(80%_80%_at_50%_100%,rgba(56,189,248,0.18),rgba(15,23,42,0))]" />
            <div className="absolute inset-0 hero-grid bg-[linear-gradient(to_right,rgba(120,120,120,0.2)_1px,transparent_1px),linear-gradient(to_bottom,rgba(120,120,120,0.2)_1px,transparent_1px)] bg-size-[48px_48px] mask-[radial-gradient(ellipse_at_bottom,black,transparent_70%)]" />
            <div className="absolute -left-20 top-10 h-40 w-120 rounded-full bg-primary/10 blur-3xl" />
            <div className="absolute -right-32 top-24 h-56 w-160 rounded-full bg-primary/10 blur-3xl" />
            <div className="absolute left-[12%] top-[28%] h-10 w-10 rotate-12 border border-primary/30 bg-background/20 backdrop-blur-sm animate-hero-float" />
            <div className="absolute left-[72%] top-[18%] h-14 w-14 -rotate-6 border border-primary/20 bg-background/10 backdrop-blur-sm animate-hero-float [animation-delay:600ms]" />
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_80%,rgba(56,189,248,0.08),transparent_40%),radial-gradient(circle_at_80%_90%,rgba(14,116,144,0.08),transparent_45%)]" />
          </div>

          {/* Hero Section */}
          <div className="border-b border-border/40">
            <div className="mx-auto max-w-7xl px-6 pt-12 pb-16 sm:pt-16 sm:pb-20">
              <div className="mx-auto max-w-2xl text-center">
                <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-border/40 bg-muted/30 px-4 py-1.5 text-sm backdrop-blur-sm animate-fade-in">
                  <span className="relative flex h-2 w-2">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-primary opacity-75"></span>
                    <span className="relative inline-flex h-2 w-2 rounded-full bg-primary"></span>
                  </span>
                  <span className="text-muted-foreground">
                    {skillsPage.total.toLocaleString("en-US")} Skills Available
                  </span>
                </div>

                <h1 className="mb-6 text-4xl font-bold tracking-tight text-foreground sm:text-6xl lg:text-7xl animate-fade-in-up [animation-delay:100ms]">
                  Find awesome <br />
                  <span className="text-primary">Agent Skills</span>
                </h1>

                <p className="text-lg leading-8 text-muted-foreground animate-fade-in-up [animation-delay:200ms]">
                  {DESCRIPTION}
                </p>
              </div>
            </div>
          </div>
        </div>

        <SkillsExplorer initialPage={skillsPage} initialQuery={query}>
          <section className="mb-14">
            <div className="mb-6 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
              <h2 className="text-2xl font-semibold tracking-tight text-foreground">
                Top repositories
              </h2>
              <Link
                className="text-sm font-semibold text-foreground transition hover:text-primary"
                href="/repos"
              >
                All {repos.length} repositories{" "}
                <span className="text-primary">→</span>
              </Link>
            </div>
            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {topRepos.map((repo) => (
                <li key={repo.id} className="max-sm:nth-[n+4]:hidden">
                  <RepoCard repo={repo} />
                </li>
              ))}
            </ul>
          </section>

          <section className="mb-14">
            <div className="mb-6 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
              <h2 className="text-2xl font-semibold tracking-tight text-foreground">
                Skills by topic
              </h2>
              <Link
                className="text-sm font-semibold text-foreground transition hover:text-primary"
                href={COLLECTIONS_PATH}
              >
                All collections <span className="text-primary">→</span>
              </Link>
            </div>
            <ul className="flex flex-wrap gap-2">
              {COLLECTIONS.map(({ slug, name }) => (
                <li key={slug}>
                  <Link
                    className="inline-flex items-center rounded-full border border-border/60 bg-background/60 px-4 py-2 text-sm font-medium text-foreground transition hover:border-primary/50 hover:text-primary"
                    href={collectionPath(slug)}
                  >
                    {name}
                  </Link>
                </li>
              ))}
            </ul>
            <p className="mt-5 text-sm text-muted-foreground">
              New to skills? Read{" "}
              <Link
                className={TEXT_LINK}
                href={guidePath("what-are-agent-skills")}
              >
                what Agent Skills are
              </Link>{" "}
              and{" "}
              <Link
                className={TEXT_LINK}
                href={guidePath("install-agent-skills")}
              >
                how to install them
              </Link>
              .
            </p>
          </section>

          {topSkillNames.length > 0 ? (
            <section className="mb-14">
              <div className="mb-6 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
                <h2 className="text-2xl font-semibold tracking-tight text-foreground">
                  Popular skill names
                </h2>
                <Link
                  className="text-sm font-semibold text-foreground transition hover:text-primary"
                  href={SKILL_NAMES_PATH}
                >
                  All {skillNames.length} skill names{" "}
                  <span className="text-primary">→</span>
                </Link>
              </div>
              <ul className="flex flex-wrap gap-2">
                {topSkillNames.map(({ slug, repositories }) => (
                  <li key={slug}>
                    <Link
                      className="inline-flex items-center gap-2 rounded-full border border-border/60 bg-background/60 px-4 py-2 text-sm font-medium text-foreground transition hover:border-primary/50 hover:text-primary"
                      href={skillNamePath(slug)}
                    >
                      {slug}
                      <span className="font-mono text-xs text-muted-foreground">
                        {repositories.toLocaleString("en-US")}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
              <p className="mt-5 text-sm text-muted-foreground">
                The number is how many repositories publish a skill under that
                name.
              </p>
            </section>
          ) : null}
        </SkillsExplorer>

        <LogoCarouselSection />

        <section className="relative border-y border-border/60 bg-muted/40 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]">
          <FaqSection />
        </section>
      </div>

      <SiteFooter />
    </div>
  );
}
