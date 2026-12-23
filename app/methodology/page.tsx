import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { pageMetadata } from "@/lib/page-metadata";
import { siteConfig } from "@/lib/site-config";
import {
  BUNDLED_FOLDERS,
  CHECKLIST_CRITERIA,
  WORDS_PER_MINUTE,
} from "@/lib/skill-facts";
import {
  MAX_INDEXABLE,
  MAX_PER_REPO,
  MIN_BODY_WORDS,
  MIN_DESCRIPTION_LENGTH,
  MIN_REPO_STARS,
  MIN_TEMPLATE_SKILLS,
} from "@/lib/skill-selection";
import { MIN_SUSPECT_REMOVALS } from "@/lib/skill-sync";
import { MAX_SKILL_FILES_PER_REPO } from "@/lib/skills-parser";
import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";

const DESCRIPTION = `How ${siteConfig.site.name} collects Agent Skills from GitHub, which skill pages it offers to search engines, and the ${CHECKLIST_CRITERIA.length} checks of its documentation checklist.`;

export const metadata: Metadata = {
  ...pageMetadata({
    title: "Methodology: How Skills Are Listed, Selected and Checked",
    description: DESCRIPTION,
    path: "/methodology",
  }),
  alternates: { canonical: "/methodology" },
};

const LINK =
  "font-semibold text-foreground underline decoration-primary/40 underline-offset-4 transition hover:text-primary";

const number = (value: number) => value.toLocaleString("en-US");

function Section({
  id,
  title,
  children,
}: {
  id: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="mt-14 scroll-mt-24" id={id}>
      <h2 className="text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
        {title}
      </h2>
      <div className="mt-4 space-y-4 text-sm leading-7 text-muted-foreground sm:text-base">
        {children}
      </div>
    </section>
  );
}

function Mono({ children }: { children: ReactNode }) {
  return (
    <code className="rounded-md bg-[#f4f4f4] px-1.5 py-0.5 font-mono text-[0.85em] break-words text-foreground">
      {children}
    </code>
  );
}

function Numbered({ children }: { children: ReactNode[] }) {
  return (
    <ol className="space-y-5">
      {children.map((item, index) => (
        <li key={index} className="flex gap-4">
          <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-primary/40 bg-primary/10 text-xs font-semibold text-primary">
            {String(index + 1).padStart(2, "0")}
          </span>
          <div className="min-w-0 flex-1">{item}</div>
        </li>
      ))}
    </ol>
  );
}

function Rule({ title, children }: { title: string; children: ReactNode }) {
  return (
    <>
      <h3 className="font-semibold text-foreground">{title}</h3>
      <p className="mt-1">{children}</p>
    </>
  );
}

function Fact({ name, children }: { name: string; children: ReactNode }) {
  return (
    <div className="grid gap-x-6 gap-y-1 py-3 sm:grid-cols-[11rem_minmax(0,1fr)]">
      <dt className="font-semibold text-foreground">{name}</dt>
      <dd className="min-w-0">{children}</dd>
    </div>
  );
}

export default function MethodologyPage() {
  return (
    <div className="min-h-screen bg-background flex flex-col">
      <SiteHeader />

      <main className="relative flex-1">
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <div className="absolute inset-x-0 top-0 h-72 bg-[radial-gradient(circle_at_top,rgba(56,189,248,0.16),transparent_65%)]" />
        </div>

        <div className="relative mx-auto w-full max-w-3xl px-6 py-14 sm:py-20">
          <p className="font-mono text-xs uppercase tracking-[0.3em] text-muted-foreground">
            Methodology
          </p>
          <h1 className="mt-4 text-3xl font-semibold tracking-tight text-foreground sm:text-5xl">
            How skills are listed, selected and checked
          </h1>
          <p className="mt-4 text-base leading-7 text-muted-foreground">
            {siteConfig.site.name} is a directory of Agent Skills: SKILL.md
            files in public GitHub repositories. This page states where the
            skills come from, which skill pages search engines are asked to
            index, how the facts on a skill page are counted and how the
            documentation checklist is decided. The numbers below are read from
            the code that applies them.
          </p>

          <nav
            aria-label="On this page"
            className="mt-8 rounded-2xl border border-border/40 bg-card/50 p-5 text-sm"
          >
            <ul className="grid gap-2 sm:grid-cols-2">
              {[
                ["#sources", "Where the skills come from"],
                ["#selection", "Which pages search engines are offered"],
                ["#facts", "How skill facts are counted"],
                ["#checklist", "The documentation checklist"],
              ].map(([href, label]) => (
                <li key={href}>
                  <a
                    className="text-foreground/80 underline decoration-border underline-offset-4 transition-colors hover:text-primary hover:decoration-primary/50"
                    href={href}
                  >
                    {label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>

          <Section id="sources" title="Where the skills come from">
            <p>
              A public GitHub repository enters the directory when someone
              submits it at{" "}
              <Link className={LINK} href="/submit">
                /submit
              </Link>
              , or when we add a repository we found on GitHub. A sync then
              reads the repository through the GitHub API and lists every skill
              it finds.
            </p>
            <ul className="list-disc space-y-2 pl-5 marker:text-primary/60">
              <li>
                A skill is a file named <Mono>SKILL.md</Mono> whose frontmatter
                has both a <Mono>name</Mono> and a <Mono>description</Mono>. A
                file without either is not listed, and neither is one marked{" "}
                <Mono>metadata.internal: true</Mono>.
              </li>
              <li>
                The sync looks in the repository&apos;s skills folder and,
                unless the submission named a folder, through its whole file
                tree, so skills grouped by topic or kept inside plugins are
                found too. Symbolic links are skipped. A repository with more
                than {number(MAX_SKILL_FILES_PER_REPO)} SKILL.md files is not
                read in full.
              </li>
              <li>
                When two files in one repository declare the same name, the
                first one found is listed: the one in the skills folder,
                otherwise the one nearest the root of the repository.
              </li>
              <li>
                Repositories are synced again in turn, the one that has waited
                longest first. A sync updates names and descriptions, the
                repository&apos;s stars, forks and license as GitHub reports
                them, and removes skills that were deleted upstream. If{" "}
                {MIN_SUSPECT_REMOVALS} or more skills and over half of a
                repository seem to vanish at once, they stay listed: the sync
                has more likely looked in the wrong folder.
              </li>
            </ul>
            <p>
              For the skills considered for search engines, a copy of SKILL.md
              is fetched from GitHub and stored. A skill page shows that copy as
              it was fetched, without its frontmatter, and states the day it was
              fetched. Nothing in it is rewritten or summarised. The other files
              of a skill are read from GitHub when a visitor opens them.
            </p>
          </Section>

          <Section
            id="selection"
            title="Which pages search engines are offered"
          >
            <p>
              Every listed skill has a page, but most skills on GitHub are
              copies of one another or carry very little text. Search engines
              are offered at most {number(MAX_INDEXABLE)} skill pages, chosen by
              the rules below. The sitemap lists those pages and no other skill
              page.
            </p>
            <Numbered>
              {[
                <Rule key="copies" title="One page per skill">
                  Skills with the same name and the same description are copies
                  of one skill, wherever they are published; so are two skills
                  with the same description inside one repository. One copy is
                  the primary: the one in the repository with the most stars,
                  then the most forks. Between equals it is the copy under the
                  repository&apos;s current name, then the page already offered,
                  then the one listed here first. The pages of the other copies
                  name the primary as their canonical address, and the
                  primary&apos;s page lists the repositories that carry a copy.
                </Rule>,
                <Rule key="stars" title="A repository people have starred">
                  The primary&apos;s repository has at least{" "}
                  {number(MIN_REPO_STARS)} GitHub stars. Stars decide only
                  whether a page is offered; they are not part of the
                  documentation checklist.
                </Rule>,
                <Rule key="description" title="A description written for it">
                  The description has at least {MIN_DESCRIPTION_LENGTH}{" "}
                  characters and was not produced by a generator. A description
                  of the form “Agent skill for X - invoke with $X” is left out,
                  and so is one that {MIN_TEMPLATE_SKILLS} or more skills of the
                  same repository share once each skill&apos;s own name is taken
                  out of it.
                </Rule>,
                <Rule key="per-repo" title="A limit per repository">
                  At most {MAX_PER_REPO} skills of one repository are offered.
                  Pages already offered keep their place; after them come the
                  skills listed here first.
                </Rule>,
                <Rule key="body" title="A SKILL.md with something to read">
                  A copy of the skill&apos;s SKILL.md is stored, its body
                  without the frontmatter has at least {MIN_BODY_WORDS} words,
                  and no page already chosen has the very same body.
                </Rule>,
                <Rule key="cap" title="A limit on the whole set">
                  Pages are chosen in order of their repository&apos;s stars
                  until {number(MAX_INDEXABLE)} are chosen.
                </Rule>,
              ]}
            </Numbered>
            <p>
              One exception: a skill page that readers have reached from a
              search engine or from another site stays offered as long as a
              SKILL.md with text is stored for it. It becomes the primary among
              its copies and is not held to rules 2 to 6.
            </p>
            <p>
              A page that is not chosen still works. If it is a copy, its
              canonical address is the primary&apos;s page; otherwise it asks
              search engines not to index it.
            </p>
          </Section>

          <Section id="facts" title="How skill facts are counted">
            <p>
              The “Skill facts” on a skill page are counted from the stored
              SKILL.md by a program, the same way for every skill. A skill
              without a stored SKILL.md shows only the dates and the facts about
              its repository.
            </p>
            <dl className="divide-y divide-border/40 border-y border-border/40">
              <Fact name="Use it when">
                The sentences of the description that say when to use the skill:
                the ones the first check of the checklist looks for. The
                description is read from the stored SKILL.md.
              </Fact>
              <Fact name="Words and minutes">
                Words are runs of characters between spaces in the body, code
                included, frontmatter excluded. Minutes are the words divided by{" "}
                {WORDS_PER_MINUTE}, rounded up.
              </Fact>
              <Fact name="Lines and sections">
                Lines of the body, and Markdown headings (lines that start with{" "}
                <Mono>#</Mono>) outside code blocks.
              </Fact>
              <Fact name="Code blocks">
                Blocks fenced with <Mono>```</Mono> or <Mono>~~~</Mono>,
                including those indented inside a list. The languages are the
                labels on the opening fences, most used first.
              </Fact>
              <Fact name="Files referenced">
                Targets of relative Markdown links that end in a file extension,
                and paths that start with{" "}
                {BUNDLED_FOLDERS.map((folder, index) => (
                  <span key={folder}>
                    {index > 0 ? ", " : null}
                    <Mono>{folder}/</Mono>
                  </span>
                ))}
                . A file mentioned by its bare name only is not detected, so the
                row is left out when nothing is found.
              </Fact>
              <Fact name="Frontmatter">
                The top-level keys of the frontmatter in the file&apos;s order,
                and the values of <Mono>allowed-tools</Mono>,{" "}
                <Mono>compatibility</Mono>, <Mono>version</Mono> (or{" "}
                <Mono>metadata.version</Mono>) and <Mono>license</Mono>.
              </Fact>
              <Fact name="License">
                The license field of the frontmatter, and the license GitHub
                detects for the repository. They are shown separately because
                they can differ.
              </Fact>
              <Fact name="Copies">
                The number of other repositories that publish a skill with the
                same name and description.
              </Fact>
              <Fact name="Dates">
                “Listed since” is the day the skill was added to the directory.
                “Last synced” is the day of the latest sync of its repository
                that found the skill; it is not the day the skill last changed
                on GitHub.
              </Fact>
            </dl>
          </Section>

          <Section id="checklist" title="The documentation checklist">
            <p>
              Each skill page with a stored SKILL.md shows{" "}
              {CHECKLIST_CRITERIA.length} checks, each met or not met, with the
              reason, and a total such as “5 of {CHECKLIST_CRITERIA.length}”.
              Every check is decided from the stored SKILL.md and from what
              GitHub reports about the repository, so anyone can verify it
              against the file.
            </p>
            <Numbered>
              {CHECKLIST_CRITERIA.map((criterion) => (
                <Rule key={criterion.id} title={criterion.label}>
                  {criterion.method}
                </Rule>
              ))}
            </Numbered>
            <div className="rounded-2xl border border-border/40 bg-card/50 p-5 sm:p-6">
              <h3 className="font-semibold text-foreground">
                What the checklist is not
              </h3>
              <ul className="mt-3 list-disc space-y-2 pl-5 marker:text-primary/60">
                <li>
                  It is not a security review. No skill is run, and no script it
                  bundles is read. Read a skill before you install it.
                </li>
                <li>
                  It does not judge whether the instructions are correct or
                  useful, only how the skill is documented. A short skill
                  without code can be a good skill and meet fewer checks.
                </li>
                <li>
                  It does not use stars, forks or any other measure of
                  popularity.
                </li>
                <li>
                  It reads the copy stored here. A skill that changed on GitHub
                  after the day shown on its page may differ.
                </li>
              </ul>
            </div>
          </Section>
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
