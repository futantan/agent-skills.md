import { CommandBlock } from "@/components/command-block";
import { PageIntro, SplitSection } from "@/components/page-intro";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { pageMetadata } from "@/lib/page-metadata";
import { siteConfig } from "@/lib/site-config";
import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";

const DESCRIPTION =
  "What Agent-Skills.md is, where its Agent Skills come from, how they are kept up to date, who maintains the site, how it is paid for and what it collects about visitors.";

export const metadata: Metadata = {
  ...pageMetadata({
    title: "About: How This Agent Skills Directory Works",
    description: DESCRIPTION,
    path: "/about",
  }),
  alternates: { canonical: "/about" },
};

const REPO_URL = "https://github.com/futantan/agent-skills.md";
const MAINTAINER_URL = "https://github.com/futantan";

const LINK =
  "font-semibold text-foreground underline decoration-brand/50 underline-offset-4 transition hover:text-brand";
const CODE =
  "rounded-md bg-foreground/5 px-1.5 py-0.5 font-mono text-[0.85em] text-foreground";

function External({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a className={LINK} href={href} rel="noopener noreferrer" target="_blank">
      {children}
    </a>
  );
}

const FACTS: { label: string; value: ReactNode }[] = [
  {
    label: "Maintainer",
    value: <External href={MAINTAINER_URL}>futantan on GitHub</External>,
  },
  {
    label: "Source code",
    value: <External href={REPO_URL}>futantan/agent-skills.md</External>,
  },
  {
    label: "Skills from",
    value: "Public GitHub repositories",
  },
  {
    label: "Paid for by",
    value: "Carbon Ads, at most one advertisement on a page",
  },
  {
    label: "Contact",
    value: (
      <Link className={LINK} href="/contact">
        GitHub issues
      </Link>
    ),
  },
];

export default function AboutPage() {
  return (
    <div className="min-h-screen bg-background flex flex-col">
      <SiteHeader />

      <main className="mx-auto container flex-1 px-4 py-8 sm:px-6 sm:py-10">
        <PageIntro
          title={
            <>
              About{" "}
              <span className="whitespace-nowrap">{siteConfig.site.name}</span>
            </>
          }
        >
          <p>
            {siteConfig.site.name} is an open-source directory of Agent Skills
            published in public GitHub repositories. This page says where the
            skills come from, how they are kept up to date, who runs the site
            and how it is paid for.
          </p>
        </PageIntro>

        <dl className="mt-10 mb-4 grid grid-cols-1 gap-x-8 gap-y-5 border-t border-line pt-6 sm:grid-cols-2 lg:grid-cols-5">
          {FACTS.map(({ label, value }) => (
            <div key={label}>
              <dt className="text-[13px] text-muted-foreground">{label}</dt>
              <dd className="mt-1 text-[15px] leading-6 text-foreground">
                {value}
              </dd>
            </div>
          ))}
        </dl>

        <SplitSection id="what" title="What this site is">
          <p>
            An Agent Skill is a folder with a{" "}
            <code className={CODE}>SKILL.md</code> file: instructions, sometimes
            with scripts and reference files, that an AI agent such as Claude
            Code, Codex, Cursor or Amp loads when a task calls for it. Skills
            are published in public GitHub repositories, and they are spread
            over a great many of them.
          </p>
          <p>
            {siteConfig.site.name} reads those repositories and gives every
            skill its own page. You can{" "}
            <Link className={LINK} href="/skills">
              browse the skills
            </Link>
            , search them from the home page, read a skill in full before you
            install it, and see which repository and author it comes from.
          </p>
        </SplitSection>

        <SplitSection id="sources" title="Where the skills come from">
          <p>
            Every skill listed here comes from a public GitHub repository. A
            repository is listed because someone pasted its link at{" "}
            <Link className={LINK} href="/submit">
              /submit
            </Link>
            , or because the maintainer found it on GitHub and added it.
          </p>
          <p>
            In each repository the site looks for{" "}
            <code className={CODE}>SKILL.md</code> files in the root, in{" "}
            <code className={CODE}>skills/</code> and in the folders agents read
            skills from, such as <code className={CODE}>.claude/skills</code> or{" "}
            <code className={CODE}>.agents/skills</code>. A file is listed when
            its frontmatter has a name and a description.
          </p>
          <p>
            Skills belong to their authors and stay under the license of their
            repository. The site stores the text of{" "}
            <code className={CODE}>SKILL.md</code> so that it can show and
            search it, and does not edit it. The other files of a skill are read
            from GitHub when you open or download them. Every skill page links
            to its source on GitHub, which is the authoritative version.
          </p>
        </SplitSection>

        <SplitSection id="updates" title="How it is kept up to date">
          <p>
            A scheduled job reads the listed repositories from GitHub again, one
            at a time, always taking the repository that has waited longest.
            Every repository is therefore checked in turn, and how long a full
            round takes depends on how many repositories are listed.
          </p>
          <p>
            A check updates the repository&apos;s stars, forks and license and
            each skill&apos;s name and description. It adds skills that are new
            and removes skills that are no longer in the repository. Submitting
            a repository again at{" "}
            <Link className={LINK} href="/submit">
              /submit
            </Link>{" "}
            runs the same check at once.
          </p>
          <p>
            A skill page shows <code className={CODE}>SKILL.md</code> as it was
            when the site last stored it, and pages are cached for up to a day,
            so a page can be behind its repository. When the difference matters,
            follow the link to GitHub.
          </p>
        </SplitSection>

        <SplitSection id="adds" title="What the site adds">
          <ul className="space-y-4">
            <li>
              <strong className="font-semibold text-foreground">
                An install command.
              </strong>{" "}
              Each skill page gives the command that installs that one skill
              with the skills CLI, for npm, pnpm, yarn and bun.
              <span className="mt-4 block">
                <CommandBlock>
                  npx skills add owner/repo --skill name
                </CommandBlock>
              </span>
            </li>
            <li>
              <strong className="font-semibold text-foreground">
                The same skill across repositories.
              </strong>{" "}
              Popular skills are copied into many repositories. A skill page
              lists the other repositories that publish the same skill under
              &ldquo;Also in&rdquo;, so you can see where else it is published.
            </li>
            <li>
              <strong className="font-semibold text-foreground">
                Ways to browse.
              </strong>{" "}
              Skills are grouped by{" "}
              <Link className={LINK} href="/repos">
                repository
              </Link>
              ,{" "}
              <Link className={LINK} href="/authors">
                author
              </Link>
              ,{" "}
              <Link className={LINK} href="/tags">
                tag
              </Link>{" "}
              and{" "}
              <Link className={LINK} href="/categories">
                category
              </Link>
              .
            </li>
            <li>
              <strong className="font-semibold text-foreground">
                Markdown and an API for agents.
              </strong>{" "}
              Every skill is also available as JSON and as Markdown, with no API
              key, and the site has an{" "}
              <a className={LINK} href="/llms.txt">
                llms.txt
              </a>
              . The{" "}
              <Link className={LINK} href="/agents">
                API page
              </Link>{" "}
              lists the endpoints.
            </li>
          </ul>
          <p>
            How skills are selected and checked is described on the{" "}
            <Link className={LINK} href="/methodology">
              methodology page
            </Link>
            .
          </p>
        </SplitSection>

        <SplitSection id="maintainer" title="Who maintains it">
          <p>
            {siteConfig.site.name} is an open-source project maintained by{" "}
            <External href={MAINTAINER_URL}>futantan</External>. The code that
            runs the site is public at{" "}
            <External href={REPO_URL}>
              github.com/futantan/agent-skills.md
            </External>
            , where anyone can read how it works, report a problem or propose a
            change.
          </p>
          <p>
            The site is not affiliated with GitHub or with the companies that
            make the agents, and it does not write the skills it lists.
          </p>
        </SplitSection>

        <SplitSection id="funding" title="How it is paid for">
          <p>
            The site is paid for by advertising from{" "}
            <External href="https://www.carbonads.net/">Carbon Ads</External>:
            at most one advertisement on a page, shown on skill pages and in the
            list of skills on the home page.
          </p>
          <p>Listing a repository is free.</p>
        </SplitSection>

        <SplitSection id="privacy" title="What it collects about visitors">
          <ul className="space-y-4">
            <li>
              <strong className="font-semibold text-foreground">
                No accounts.
              </strong>{" "}
              There is nothing to sign up for, and the site&apos;s own code sets
              no cookies.
            </li>
            <li>
              <strong className="font-semibold text-foreground">
                Visit statistics.
              </strong>{" "}
              Page views, clicks on outbound links, file downloads and uses of a
              copy button are counted with{" "}
              <External href="https://plausible.io/">
                Plausible Analytics
              </External>
              , running on the maintainer&apos;s own server instead of a third
              party&apos;s. Plausible works without cookies and does not follow
              visitors from one site to another.
            </li>
            <li>
              <strong className="font-semibold text-foreground">
                The advertisement.
              </strong>{" "}
              It is loaded from Carbon Ads&apos; servers, so on pages that show
              one your browser makes a request to Carbon Ads, which handles it
              under its own privacy policy.
            </li>
            <li>
              <strong className="font-semibold text-foreground">
                The submit form.
              </strong>{" "}
              It takes the link of a public GitHub repository and asks nothing
              about you.
            </li>
          </ul>
        </SplitSection>

        <p className="border-t border-line pt-8 pb-6 text-base leading-7 text-foreground/80">
          Next:{" "}
          <Link className={LINK} href="/methodology">
            how skills are selected and checked
          </Link>
          , or{" "}
          <Link className={LINK} href="/contact">
            how to report a correction, removal or bug
          </Link>
          .
        </p>
      </main>

      <SiteFooter />
    </div>
  );
}
