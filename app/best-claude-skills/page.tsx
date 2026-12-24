import { Breadcrumbs } from "@/components/breadcrumbs";
import { CarbonAdSlot } from "@/components/carbon-ad";
import { CodeBlockCommand } from "@/components/code-block-command";
import { IntentLink } from "@/components/intent-link";
import { JsonLd } from "@/components/json-ld";
import { PageTitle } from "@/components/page-intro";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import {
  BEST_SKILLS_PATH,
  BEST_SKILLS_REVIEWED,
  BEST_SKILLS_SHOWN,
  fetchBestSkills,
  TASKS,
} from "@/lib/best-claude-skills";
import { collectionPath, findCollection } from "@/lib/collections";
import { pageMetadata } from "@/lib/page-metadata";
import { buildInstallCommands } from "@/lib/skill-seo";
import { collectionJsonLd, faqJsonLd } from "@/lib/structured-data";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

// The counts read the database, which the production build cannot reach; the
// query is cached for a day.
export const dynamic = "force-dynamic";

const DESCRIPTION = `${BEST_SKILLS_SHOWN} Claude skills ranked by how many GitHub owners copied them, with what each does and needs, plus picks for coding, design, documents, games and study.`;

export const metadata: Metadata = {
  ...pageMetadata({
    title: `Best Claude Skills: ${BEST_SKILLS_SHOWN} Ranked by Copies on GitHub`,
    description: DESCRIPTION,
    path: BEST_SKILLS_PATH,
  }),
  alternates: { canonical: BEST_SKILLS_PATH },
};

type BestSkills = Awaited<ReturnType<typeof fetchBestSkills>>;

const NAMED_IN_ANSWER = 5;

const REVIEWED_LABEL = new Intl.DateTimeFormat("en-US", {
  dateStyle: "long",
  timeZone: "UTC",
}).format(new Date(`${BEST_SKILLS_REVIEWED}T00:00:00Z`));

const number = (value: number) => value.toLocaleString("en-US");

const ownersLabel = (value: number) =>
  `${number(value)} ${value === 1 ? "owner" : "owners"}`;

const listOf = (items: string[]) =>
  new Intl.ListFormat("en-US", { type: "conjunction" }).format(items);

const TEXT_LINK =
  "font-semibold text-foreground underline decoration-brand/50 underline-offset-4 transition hover:text-brand";

const SECTION_HEADING =
  "font-display text-2xl font-semibold tracking-tight text-foreground";

const SECTION_INTRO = "mt-2 max-w-3xl text-sm leading-6 text-muted-foreground";

const CODE =
  "rounded-md bg-foreground/5 px-1.5 py-0.5 font-mono text-[13px] text-foreground wrap-anywhere box-decoration-clone [font-variant-ligatures:none]";

// Questions people search for next to "best claude skills", answered with the
// counts of the day. One that names a skill no longer listed is left out.
function questionsOf({ ranking, byName }: BestSkills) {
  const owners = (name: string) => byName.get(name)?.owners;
  const [design, react, testing, mobile] = [
    "frontend-design",
    "vercel-react-best-practices",
    "webapp-testing",
    "react-native-architecture",
  ].map(owners);

  const shownPerRepository = new Map<string, number>();
  for (const { repo } of ranking) {
    shownPerRepository.set(repo, (shownPerRepository.get(repo) ?? 0) + 1);
  }
  const [[mainRepository, mainCount], ...otherRepositories] = [
    ...shownPerRepository,
  ].sort((a, b) => b[1] - a[1]);

  return [
    design && {
      question: "What is the best Claude skill for website design?",
      answer: `frontend-design from Anthropic. ${ownersLabel(design)} besides Anthropic keep a copy, more than for any other design skill on this page. It has Claude choose colors, type and layout for the subject before it writes code. Use web-design-guidelines afterwards to review the result.`,
    },
    react &&
      testing &&
      mobile && {
        question: "Which Claude skills are best for app development?",
        answer: `For a web app, webapp-testing (${ownersLabel(testing)}) checks the running app in a browser, and vercel-react-best-practices (${ownersLabel(react)}) covers React and Next.js. For a mobile app, react-native-architecture from wshobson/agents covers React Native with Expo. It is copied far less: ${ownersLabel(mobile)}.`,
      },
    {
      question: "Where are the best Claude skills on GitHub?",
      answer: `Start with ${mainRepository}: ${mainCount} of the ${ranking.length} skills in the ranking come from it.${
        otherRepositories.length > 0
          ? ` The others are in ${listOf(otherRepositories.map(([repo]) => repo))}.`
          : ""
      }`,
    },
    byName.has("notebooklm") &&
      byName.has("citation-management") && {
        question: "Which Claude skills are useful for students?",
        answer:
          "notebooklm answers questions from the sources you uploaded to Google NotebookLM, citation-management builds and checks a reference list, and pdf pulls text and tables out of papers. For an essay, content-research-writer gives feedback one section at a time.",
      },
  ].filter((item) => typeof item === "object");
}

export default async function BestClaudeSkillsPage() {
  const best = await fetchBestSkills();
  const { ranking, byName } = best;
  const [first] = ranking;
  if (!first) {
    notFound();
  }

  const questions = questionsOf(best);
  const installCommands = buildInstallCommands(first.repo, first.name);

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <SiteHeader />

      <main className="mx-auto container flex-1 px-4 py-6 sm:px-6 sm:py-8">
        <Breadcrumbs
          items={[
            { name: "skills", path: "/skills" },
            { name: "best claude skills", path: BEST_SKILLS_PATH },
          ]}
        />
        <JsonLd
          data={collectionJsonLd({
            name: "Best Claude skills",
            description: DESCRIPTION,
            path: BEST_SKILLS_PATH,
            items: ranking.map(({ name, href }) => ({ name, path: href })),
          })}
        />
        <JsonLd data={faqJsonLd(questions)} />

        <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_23.5rem]">
          <div className="min-w-0">
            <PageTitle>Best Claude skills</PageTitle>
            <p className="mt-4 text-sm text-muted-foreground sm:text-[15px]">
              Ranked by copies · text reviewed{" "}
              <time dateTime={BEST_SKILLS_REVIEWED}>{REVIEWED_LABEL}</time>
            </p>
            <p className="mt-5 max-w-[68ch] text-base leading-7 text-foreground/80 sm:text-[17px]">
              Judged by how many people copy them into their own GitHub
              projects, the best Claude skills are{" "}
              {listOf(
                ranking
                  .slice(0, NAMED_IN_ANSWER)
                  .map(({ name, job }) => `${name} for ${job}`)
              )}
              . {first.name} leads: {ownersLabel(first.owners)} besides its
              publisher keep a copy.
            </p>
            <nav aria-label="On this page" className="mt-6 text-[15px]">
              <ul className="flex flex-wrap gap-x-6 gap-y-2">
                {[
                  ["#ranking", "The ranking"],
                  ["#by-task", "By task"],
                  ["#method", "How this list is made"],
                  ["#install", "How to install"],
                  ["#questions", "Questions"],
                ].map(([href, label]) => (
                  <li key={href}>
                    <a
                      className="text-foreground/80 underline decoration-border underline-offset-4 transition-colors hover:text-brand hover:decoration-brand/50"
                      href={href}
                    >
                      {label}
                    </a>
                  </li>
                ))}
              </ul>
            </nav>
          </div>
          <CarbonAdSlot className="max-sm:-mx-4 max-sm:w-auto" />
        </div>

        <section aria-labelledby="ranking" className="pt-12">
          <h2 className={`${SECTION_HEADING} scroll-mt-24`} id="ranking">
            The {ranking.length} most copied Claude skills
          </h2>
          <p className={SECTION_INTRO}>
            The number is how many GitHub owners, other than the publisher, keep
            the skill in a repository of their own. An owner with ten
            repositories counts once. Skills with the same number are in
            alphabetical order.
          </p>

          <ol className="mt-6 divide-y divide-line overflow-hidden rounded-xl border border-line bg-card">
            {ranking.map((skill, index) => (
              <li
                key={skill.name}
                className="grid grid-cols-[1.75rem_minmax(0,1fr)] gap-x-3 px-4 py-6 sm:px-6 md:grid-cols-[2.5rem_minmax(0,1fr)_10rem] md:gap-x-6"
              >
                <span
                  aria-hidden="true"
                  className="pt-1.5 font-mono text-xs text-muted-foreground max-md:order-first"
                >
                  {index + 1}
                </span>
                <div className="min-w-0 max-md:col-start-2">
                  <h3 className="font-display text-xl leading-7 font-semibold tracking-tight wrap-anywhere">
                    <IntentLink
                      className="text-foreground transition-colors hover:text-brand"
                      href={skill.href}
                    >
                      {skill.name}
                    </IntentLink>
                  </h3>
                  <p className="mt-1 text-[13px] text-muted-foreground">
                    Published in{" "}
                    <a
                      className="underline-offset-4 transition-colors hover:text-brand hover:underline"
                      href={`https://github.com/${skill.repo}`}
                      rel="noopener noreferrer"
                      target="_blank"
                    >
                      {skill.repo}
                    </a>
                  </p>
                  <p className="mt-3 max-w-[70ch] text-[15px] leading-6 text-foreground/80">
                    {skill.what}
                  </p>
                  <p className="mt-2 max-w-[70ch] text-sm leading-6 text-muted-foreground">
                    <span className="font-semibold text-foreground">
                      Needs:{" "}
                    </span>
                    {skill.needs}
                  </p>
                  <p className="mt-3">
                    <code className={CODE}>
                      npx skills add {skill.repo}{" "}
                      {/* Kept whole, or a narrow screen breaks it after "--". */}
                      <span className="inline-block">--skill {skill.name}</span>
                    </code>
                  </p>
                </div>
                <div className="max-md:order-first max-md:mb-2 max-md:flex max-md:items-baseline max-md:gap-2 md:text-right">
                  <span className="font-display text-2xl leading-none font-semibold tracking-tight text-brand tabular-nums md:text-4xl">
                    {number(skill.owners)}
                  </span>{" "}
                  <span className="text-[13px] text-muted-foreground md:mt-1.5 md:block">
                    {skill.owners === 1 ? "owner" : "owners"}
                  </span>
                  {/* The count against the first row's. */}
                  <span
                    aria-hidden="true"
                    className="mt-3 ml-auto block h-1 w-full overflow-hidden rounded-full bg-foreground/8 max-md:hidden"
                  >
                    <span
                      className="block h-full rounded-full bg-primary"
                      style={{
                        width: `${(skill.owners / first.owners) * 100}%`,
                      }}
                    />
                  </span>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <section aria-labelledby="by-task" className="pt-14">
          <h2 className={`${SECTION_HEADING} scroll-mt-24`} id="by-task">
            Best Claude skills by task
          </h2>
          <p className={SECTION_INTRO}>
            Chosen by the same count and by reading each SKILL.md. The number
            after a name is its owners.
          </p>
          <div className="mt-6 border-b border-line">
            {TASKS.map((task) => {
              const collection = task.collection
                ? findCollection(task.collection)
                : null;
              const picks = task.picks.flatMap(({ name, line }) => {
                const skill = byName.get(name);
                return skill ? [{ ...skill, line }] : [];
              });
              return picks.length > 0 ? (
                <section
                  key={task.id}
                  aria-labelledby={task.id}
                  className="grid gap-x-10 gap-y-5 border-t border-line py-8 lg:grid-cols-[20rem_minmax(0,1fr)]"
                >
                  <div>
                    <h3
                      className="scroll-mt-24 font-display text-xl leading-7 font-semibold tracking-tight text-balance text-foreground"
                      id={task.id}
                    >
                      {task.title}
                    </h3>
                    <p className="mt-2 max-w-[60ch] text-sm leading-6 text-muted-foreground">
                      {task.intro}
                    </p>
                    {collection ? (
                      <p className="mt-3 text-sm">
                        <IntentLink
                          className={TEXT_LINK}
                          href={collectionPath(collection.slug)}
                        >
                          See the {collection.name.toLowerCase()} collection
                        </IntentLink>
                      </p>
                    ) : null}
                  </div>
                  <ul className="min-w-0 space-y-4">
                    {picks.map((pick) => (
                      <li key={pick.name}>
                        <p className="flex flex-wrap items-baseline gap-x-3">
                          <IntentLink
                            className="font-semibold wrap-anywhere text-foreground transition-colors hover:text-brand"
                            href={pick.href}
                          >
                            {pick.name}
                          </IntentLink>
                          <span className="text-[13px] text-muted-foreground tabular-nums">
                            {ownersLabel(pick.owners)} · {pick.repo}
                          </span>
                        </p>
                        <p className="mt-0.5 max-w-[70ch] text-[15px] leading-6 text-foreground/80">
                          {pick.line}
                        </p>
                      </li>
                    ))}
                  </ul>
                </section>
              ) : null;
            })}
          </div>
        </section>

        <section aria-labelledby="method" className="pt-14">
          <h2 className={`${SECTION_HEADING} scroll-mt-24`} id="method">
            How this list is made
          </h2>
          <div className="mt-4 max-w-3xl space-y-4 text-base leading-7 text-foreground/80">
            <p>
              We look through every public GitHub repository in this directory
              for a skill with the same name, or an earlier one, and a
              description that begins the way the publisher&apos;s does, or did
              in an earlier version. Then we count the owners of those
              repositories. The publisher is left out, and so are repositories
              GitHub marks as forks. The counts are recomputed at most once a
              day.
            </p>
            <p>
              Popular skills are republished by many accounts, so we traced each
              one to its first publisher by hand, through the Git history of the
              repositories. One skill is missing on purpose: template-skill,
              Anthropic&apos;s blank starting file, is copied often and does
              nothing by itself.
            </p>
            <p>
              A copy shows that someone took the skill into a project. It does
              not show that they use it, or that it is good. The count favors
              skills that have been public for longer, misses people who install
              a skill without committing it, and covers the repositories we
              know, some of which have since been deleted. A copy with a
              rewritten description is not counted.
            </p>
            <p>
              We read each SKILL.md to write its entry. We did not run the
              skills or check them for security, so read a skill before you
              install it. The text was last reviewed on {REVIEWED_LABEL}. The{" "}
              <Link className={TEXT_LINK} href="/methodology">
                methodology
              </Link>{" "}
              explains how repositories enter the directory.
            </p>
          </div>
        </section>

        <section aria-labelledby="install" className="pt-14">
          <h2 className={`${SECTION_HEADING} scroll-mt-24`} id="install">
            How to install a Claude skill
          </h2>
          <p className={SECTION_INTRO}>
            Run the command from an entry in your project folder. It needs
            Node.js and installs the skill for Claude Code and the other agents
            it finds on your machine. For {first.name}:
          </p>
          <div className="mt-4">
            <CodeBlockCommand
              __bun__={installCommands.bun}
              __npm__={installCommands.npm}
              __pnpm__={installCommands.pnpm}
              __yarn__={installCommands.yarn}
            />
          </div>
          <p className="mt-4 max-w-3xl text-sm leading-6 text-muted-foreground">
            The guide{" "}
            <Link className={TEXT_LINK} href="/guides/install-agent-skills">
              How to install Agent Skills
            </Link>{" "}
            covers other agents, copying a folder by hand, and what to check
            first.
          </p>
        </section>

        <section aria-labelledby="questions" className="pt-14">
          <h2 className={`${SECTION_HEADING} scroll-mt-24`} id="questions">
            Questions about Claude skills
          </h2>
          <dl className="mt-5 max-w-3xl border-b border-line">
            {questions.map(({ question, answer }) => (
              <div key={question} className="border-t border-line py-5">
                <dt className="font-semibold text-foreground">{question}</dt>
                <dd className="mt-2 text-[15px] leading-7 text-foreground/80">
                  {answer}
                </dd>
              </div>
            ))}
          </dl>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
