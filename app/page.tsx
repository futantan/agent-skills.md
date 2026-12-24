import { IntentLink } from "@/components/intent-link";
import { JsonLd } from "@/components/json-ld";
import { FaqSection } from "@/components/faq-section";
import { LogoCarouselSection } from "@/components/logo-carousel-section";
import { NewSkillsSection } from "@/components/new-skills-section";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { SkillSheet } from "@/components/skill-sheet";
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
import { repoPath } from "@/lib/skill-seo";
import { fetchSkillNameIndex } from "@/lib/skill-name-queries";
import { SKILL_NAMES_PATH, skillNamePath } from "@/lib/skill-names";
import { websiteJsonLd } from "@/lib/structured-data";
import { DEFAULT_PAGE_SIZE } from "@/lib/skills-pagination";
import type { Metadata } from "next";

const TOP_REPOS = 6;
const TOP_SKILL_NAMES = 12;
const TEXT_LINK =
  "font-semibold text-foreground underline decoration-brand/50 underline-offset-4 transition-colors hover:text-brand";

// Where each SKILL.md sheet sits in the fan beside the search box.
const SHEETS = [
  { angle: "-7deg", className: "top-6 -left-6 z-1 max-xl:hidden" },
  { angle: "3deg", className: "top-0 left-28 z-2 max-xl:left-0" },
  { angle: "9deg", className: "top-10 left-62 z-3 max-xl:left-34" },
];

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

  const mostCarried = topSkillNames[0]?.repositories ?? 1;
  const sheets = skillNames
    .filter(({ description }) => description !== "")
    .slice(0, SHEETS.length);

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <SiteHeader />
      <JsonLd data={websiteJsonLd()} />

      <div className="flex-1">
        <SkillsExplorer
          art={SHEETS.slice(0, sheets.length).map((place, index) => (
            <SkillSheet
              key={sheets[index].slug}
              angle={place.angle}
              className={place.className}
              delay={`${index * 90}ms`}
              sheet={sheets[index]}
            />
          ))}
          hero={
            <>
              <h1 className="font-display text-[2.75rem] leading-[0.98] font-semibold tracking-[-0.035em] text-balance sm:text-6xl xl:text-7xl">
                Find awesome{" "}
                <span className="text-brand-bright sm:block">Agent Skills</span>
              </h1>
              <p className="mt-5 max-w-2xl text-base leading-7 text-ink-foreground/85 sm:text-lg">
                {DESCRIPTION}
              </p>
            </>
          }
          initialPage={skillsPage}
          initialQuery={query}
          rail={
            <section>
              <SectionHeading href="/repos" more={`All ${repos.length}`}>
                Top repositories
              </SectionHeading>
              <ul>
                {topRepos.map((repo) => (
                  <li key={repo.id} className="border-t border-line">
                    <IntentLink
                      className="group flex items-center gap-3 py-2.5 focus-visible:outline-2 focus-visible:outline-brand"
                      href={repoPath(repo.id)}
                    >
                      {repo.ownerAvatarUrl ? (
                        <img
                          alt=""
                          className="size-8 shrink-0 rounded-full border border-line object-cover"
                          height={32}
                          loading="lazy"
                          src={repo.ownerAvatarUrl}
                          width={32}
                        />
                      ) : null}
                      <span className="min-w-0 flex-1 truncate text-sm font-semibold text-foreground group-hover:text-brand">
                        {repo.id}
                      </span>
                      <span className="shrink-0 text-[13px] text-muted-foreground tabular-nums">
                        {repo.skillCount} skills
                      </span>
                    </IntentLink>
                  </li>
                ))}
              </ul>
            </section>
          }
        >
          <NewSkillsSection />
          <div className="mt-16 grid gap-x-10 gap-y-14 lg:grid-cols-2">
            <section>
              <SectionHeading href={COLLECTIONS_PATH} more="All collections">
                Skills by topic
              </SectionHeading>
              <ul className="grid grid-cols-2 gap-x-6 border-b border-line">
                {COLLECTIONS.map(({ slug, name }) => (
                  <li key={slug} className="border-t border-line">
                    <IntentLink
                      className="group flex items-center justify-between gap-2 py-3.5 font-display font-semibold tracking-tight text-foreground hover:text-brand focus-visible:outline-2 focus-visible:outline-brand sm:text-lg"
                      href={collectionPath(slug)}
                    >
                      {name}
                      <span
                        aria-hidden="true"
                        className="text-brand transition-transform group-hover:translate-x-0.5"
                      >
                        →
                      </span>
                    </IntentLink>
                  </li>
                ))}
              </ul>
              <p className="mt-5 text-sm text-muted-foreground">
                New to skills? Read{" "}
                <IntentLink
                  className={TEXT_LINK}
                  href={guidePath("what-are-agent-skills")}
                >
                  what Agent Skills are
                </IntentLink>{" "}
                and{" "}
                <IntentLink
                  className={TEXT_LINK}
                  href={guidePath("install-agent-skills")}
                >
                  how to install them
                </IntentLink>
                .
              </p>
            </section>

            {topSkillNames.length > 0 ? (
              <section>
                <SectionHeading
                  href={SKILL_NAMES_PATH}
                  more={`All ${skillNames.length} skill names`}
                >
                  Popular skill names
                </SectionHeading>
                <ul className="grid gap-x-6 border-t border-line pt-2 sm:grid-cols-2">
                  {topSkillNames.map(({ slug, repositories }) => (
                    <li key={slug} className="min-w-0">
                      <IntentLink
                        className="group block py-1.5 focus-visible:outline-2 focus-visible:outline-brand"
                        href={skillNamePath(slug)}
                      >
                        <span className="flex items-baseline justify-between gap-3 text-sm">
                          <span className="truncate font-semibold text-foreground group-hover:text-brand">
                            {slug}
                          </span>
                          <span className="text-muted-foreground tabular-nums">
                            {repositories.toLocaleString("en-US")}
                          </span>
                        </span>
                        <span
                          aria-hidden="true"
                          className="mt-1.5 block h-1.5 rounded-full bg-foreground/8"
                        >
                          <span
                            className="block h-full rounded-full bg-primary"
                            style={{
                              width: `${(repositories / mostCarried) * 100}%`,
                            }}
                          />
                        </span>
                      </IntentLink>
                    </li>
                  ))}
                </ul>
                <p className="mt-5 text-sm text-muted-foreground">
                  The number is how many repositories publish a skill under that
                  name.
                </p>
              </section>
            ) : null}
          </div>
        </SkillsExplorer>

        <LogoCarouselSection />
        <FaqSection />
      </div>

      <SiteFooter />
    </div>
  );
}

function SectionHeading({
  href,
  more,
  children,
}: {
  href: string;
  more: string;
  children: string;
}) {
  return (
    <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
      <h2 className="font-display text-2xl font-semibold tracking-tight text-foreground">
        {children}
      </h2>
      <IntentLink
        className="text-sm font-semibold text-foreground hover:text-brand"
        href={href}
      >
        {more} <span className="text-brand">→</span>
      </IntentLink>
    </div>
  );
}
