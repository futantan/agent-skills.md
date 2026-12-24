import { IntentLink } from "@/components/intent-link";
import { JsonLd } from "@/components/json-ld";
import { PaginationNav } from "@/components/pagination-nav";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { client } from "@/lib/api/orpc";
import { hubMetadata } from "@/lib/page-metadata";
import {
  parseHubPage,
  skillHubPath,
  skillPath,
  summarize,
} from "@/lib/skill-seo";
import { itemListJsonLd } from "@/lib/structured-data";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

type SkillsHubProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

const DESCRIPTION_PREVIEW_LENGTH = 140;

const DESCRIPTION =
  "Browse the top Agent Skills, ranked by GitHub stars, each with its full SKILL.md and an install command.";

export async function generateMetadata({
  searchParams,
}: SkillsHubProps): Promise<Metadata> {
  return hubMetadata({
    title: "Browse Agent Skills",
    description: DESCRIPTION,
    page: parseHubPage((await searchParams).page),
    buildPath: skillHubPath,
  });
}

export default async function SkillsHubPage({ searchParams }: SkillsHubProps) {
  const page = parseHubPage((await searchParams).page);
  if (!page) {
    notFound();
  }

  const skills = await client.skills.listIndexable({ page });
  if (skills.items.length === 0) {
    notFound();
  }

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <SiteHeader />

      <main className="mx-auto container flex-1 px-4 py-8 sm:px-6 sm:py-10">
        <JsonLd
          data={itemListJsonLd(
            skills.items.map(({ id, name }) => ({ name, path: skillPath(id) })),
            (skills.page - 1) * skills.pageSize + 1
          )}
        />
        <div className="mb-10 max-w-2xl">
          <h1 className="font-display text-[2.5rem] leading-none font-semibold tracking-[-0.035em] text-foreground sm:text-6xl">
            Browse Agent Skills
          </h1>
          <p className="mt-3 text-base leading-7 text-foreground/80 sm:mt-4 sm:text-[17px]">
            {DESCRIPTION}
          </p>
        </div>

        {/* Plain links and text: a hub page lists 100 skills, so per-item markup
            and client components are what weigh it down. */}
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {skills.items.map((skill) => (
            <li key={skill.id}>
              <IntentLink
                className="group flex h-full flex-col rounded-xl border border-line bg-card p-5 transition-colors hover:border-brand"
                href={skillPath(skill.id)}
              >
                <span className="block font-display text-lg font-semibold tracking-tight wrap-anywhere text-foreground group-hover:text-brand">
                  {skill.name}
                </span>
                <span className="mt-1.5 line-clamp-4 text-sm leading-5.5 wrap-break-word text-foreground/75">
                  {summarize(skill.description, DESCRIPTION_PREVIEW_LENGTH)}
                </span>
                <span className="mt-auto block pt-4 text-[13px] text-muted-foreground tabular-nums">
                  ★ {(skill.repoStars ?? 0).toLocaleString()}
                </span>
              </IntentLink>
            </li>
          ))}
        </ul>

        <PaginationNav
          buildHref={skillHubPath}
          currentPage={skills.page}
          totalItems={skills.total}
          totalPages={skills.totalPages}
        />
      </main>

      <SiteFooter />
    </div>
  );
}
