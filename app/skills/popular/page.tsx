import { Breadcrumbs } from "@/components/breadcrumbs";
import { CarbonAdSlot } from "@/components/carbon-ad";
import { IntentLink } from "@/components/intent-link";
import { PageTitle } from "@/components/page-intro";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { oneLine } from "@/lib/collections";
import { pageMetadata } from "@/lib/page-metadata";
import { fetchPopularSkills, POPULAR_SKILLS_PATH } from "@/lib/sitemap-queries";
import { skillPath, summarize } from "@/lib/skill-seo";
import type { Metadata } from "next";
import Link from "next/link";

import { groupByTopic } from "./topics";

// The list reads the database, which the production build cannot reach.
export const dynamic = "force-dynamic";

// The day scripts/visited-skills.ts last rewrote the list.
const UPDATED = "2026-12-24";

// Half a thousand rows: a longer line would take the page past 400 KB.
const DESCRIPTION_LENGTH = 100;

const TEXT_LINK =
  "font-semibold text-foreground underline decoration-brand/50 underline-offset-4 transition hover:text-brand";

export const metadata: Metadata = {
  ...pageMetadata({
    title: "Most Read Agent Skills, by Topic",
    description:
      "The agent skills readers of this site have opened most since January 2026, grouped by topic, with repository, GitHub stars and a one-line description.",
    path: POPULAR_SKILLS_PATH,
  }),
  alternates: { canonical: POPULAR_SKILLS_PATH },
};

export default async function PopularSkillsPage() {
  const skills = await fetchPopularSkills();
  const groups = groupByTopic(skills);

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <SiteHeader />

      <main className="mx-auto container flex-1 px-4 py-6 sm:px-6 sm:py-8">
        <Breadcrumbs
          items={[
            { name: "skills", path: "/skills" },
            { name: "most read", path: POPULAR_SKILLS_PATH },
          ]}
        />

        <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_23.5rem]">
          <div className="min-w-0">
            <PageTitle>Most read agent skills</PageTitle>
            <p className="mt-4 text-sm text-muted-foreground sm:text-[15px]">
              {skills.length} skills · Last updated{" "}
              <time dateTime={UPDATED}>{UPDATED}</time>
            </p>
            <div className="mt-5 max-w-[68ch] space-y-4 text-base leading-7 text-foreground/80 sm:text-[17px]">
              <p>
                The skills readers of this site have opened most since January
                2026. The list is updated by hand. Skills are grouped by topic,
                from their names and descriptions, and the most read come first
                in each group.
              </p>
              <p>
                Being read often says nothing about quality: we have not tested
                these skills. Stars count for the whole repository. To see
                everything in the directory,{" "}
                <Link className={TEXT_LINK} href="/skills">
                  browse all skills
                </Link>
                .
              </p>
            </div>
          </div>
          <CarbonAdSlot className="max-sm:-mx-4 max-sm:w-auto" />
        </div>

        <nav aria-label="Topics" className="mt-10">
          <ul className="flex flex-wrap gap-2">
            {groups.map((group) => (
              <li key={group.id}>
                <a
                  className="inline-flex items-center gap-2 rounded-lg border border-line bg-card px-3 py-1.5 text-sm font-medium text-foreground transition hover:border-brand hover:text-brand"
                  href={`#${group.id}`}
                >
                  {group.name}
                  <span className="text-muted-foreground tabular-nums">
                    {group.skills.length}
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </nav>

        {groups.map((group) => (
          <section
            key={group.id}
            aria-labelledby={`${group.id}-heading`}
            className="scroll-mt-14 pt-12"
            id={group.id}
          >
            <h2
              className="font-display text-2xl font-semibold tracking-tight text-foreground"
              id={`${group.id}-heading`}
            >
              {group.name}
            </h2>
            {/* The list styles its rows: classes on each would be sent twice
                for every skill, as HTML and as data. */}
            <ul className="mt-5 grid gap-x-10 border-b border-line md:grid-cols-2 xl:grid-cols-3 [&_a]:font-semibold [&_a]:wrap-anywhere [&_a]:text-foreground [&_a]:transition-colors [&_a:hover]:text-brand [&_li]:min-w-0 [&_li]:border-t [&_li]:border-line [&_li]:py-3.5 [&_p]:mt-1 [&_p]:text-sm [&_p]:leading-5.5 [&_p]:wrap-anywhere [&_p]:text-foreground/75 [&_small]:block [&_small]:text-[13px] [&_small]:wrap-anywhere [&_small]:text-muted-foreground">
              {group.skills.map((skill) => (
                <li key={skill.id}>
                  <IntentLink href={skillPath(skill.id)}>
                    {skill.name}
                  </IntentLink>
                  <small>
                    {`${skill.repoId} · ★ ${skill.stars.toLocaleString("en-US")}`}
                  </small>
                  <p>
                    {summarize(oneLine(skill.description), DESCRIPTION_LENGTH)}
                  </p>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </main>

      <SiteFooter />
    </div>
  );
}
