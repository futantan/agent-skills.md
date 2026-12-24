import { Breadcrumbs } from "@/components/breadcrumbs";
import { CarbonAdSlot } from "@/components/carbon-ad";
import { JsonLd } from "@/components/json-ld";
import { PageTitle, SplitSection } from "@/components/page-intro";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { pageMetadata } from "@/lib/page-metadata";
import { absoluteUrl } from "@/lib/site-config";
import { CHECKLIST_CRITERIA, MAX_NAME_LENGTH } from "@/lib/skill-facts";
import { MAX_DESCRIPTION_LENGTH } from "@/lib/skill-md-check";
import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { SkillMdValidator } from "./skill-md-validator";

const PATH = "/tools/skill-md-validator";
const DESCRIPTION =
  "Check a SKILL.md file for Claude Code and other agents: frontmatter, name, description and fields, with the line and the fix. Free, and nothing is uploaded.";

export const metadata: Metadata = {
  ...pageMetadata({
    title: "SKILL.md Validator: Check a Claude Skill File",
    description: DESCRIPTION,
    path: PATH,
  }),
  alternates: { canonical: PATH },
};

const LINK =
  "font-semibold text-foreground underline decoration-brand/50 underline-offset-4 transition hover:text-brand";

function Mono({ children }: { children: ReactNode }) {
  return (
    <code className="rounded-md bg-foreground/5 px-1.5 py-0.5 font-mono text-[0.85em] break-words text-foreground">
      {children}
    </code>
  );
}

function Problem({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="py-4">
      <dt className="font-semibold text-foreground">{title}</dt>
      <dd className="mt-1">{children}</dd>
    </div>
  );
}

export default function SkillMdValidatorPage() {
  return (
    <div className="min-h-screen bg-background flex flex-col">
      <SiteHeader />
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "WebApplication",
          name: "SKILL.md validator",
          description: DESCRIPTION,
          url: absoluteUrl(PATH),
          applicationCategory: "DeveloperApplication",
          operatingSystem: "Any",
          browserRequirements: "Requires JavaScript",
          offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
        }}
      />

      <main className="mx-auto container flex-1 px-4 py-6 sm:px-6 sm:py-8">
        <Breadcrumbs items={[{ name: "SKILL.md validator", path: PATH }]} />

        <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_23.5rem]">
          <div className="min-w-0">
            <PageTitle>SKILL.md validator</PageTitle>
            <p className="mt-5 max-w-[68ch] text-base leading-7 text-foreground/80 sm:text-[17px]">
              Paste a SKILL.md file to see what is wrong with it, on which line,
              and how to fix it. The validator checks the format against the
              Agent Skills specification: the frontmatter, the name, the
              description and the optional fields. It then goes through the{" "}
              {CHECKLIST_CRITERIA.length} points of the documentation checklist
              that every skill page on this site shows. The result changes as
              you type.
            </p>
          </div>
          <CarbonAdSlot className="max-sm:-mx-4 max-sm:w-auto" />
        </div>

        <div className="mt-6 mb-14 lg:mt-4">
          <SkillMdValidator />
        </div>

        <SplitSection id="common-problems" title="Common problems and fixes">
          <p>
            On December 24, 2026 we ran the format check on 3,000 SKILL.md files
            stored here, from 446 repositories. 632 of them had at least one
            problem. These came up most, or do the most harm.
          </p>
          <dl className="divide-y divide-line border-y border-line">
            <Problem title="A field the specification does not have (550 files)">
              <Mono>version</Mono>, <Mono>author</Mono> and <Mono>tags</Mono>{" "}
              are not fields of their own. Put them under <Mono>metadata:</Mono>
              , indented by two spaces. claude.ai refuses to upload a skill with
              an unknown field.
            </Problem>
            <Problem title="A name with capitals or spaces (57 files)">
              Use lowercase letters, digits and single hyphens, at most{" "}
              {MAX_NAME_LENGTH} characters. <Mono>PDF Tools</Mono> becomes{" "}
              <Mono>pdf-tools</Mono>.
            </Problem>
            <Problem title="A name that differs from the folder (46 files)">
              The skill <Mono>pdf-tools</Mono> belongs in{" "}
              <Mono>pdf-tools/SKILL.md</Mono>. Rename the folder or the skill.
            </Problem>
            <Problem title="A colon inside the description (17 files)">
              In YAML, a colon and a space start a new field, so{" "}
              <Mono>description: Makes charts. Triggers: chart, plot</Mono> is
              not valid. Claude Code then loads the skill without its
              description and cannot tell when to use it. Write{" "}
              <Mono>description: &gt;-</Mono> and put the text on the next line,
              indented by two spaces.
            </Problem>
            <Problem title="A description that is too long (5 files)">
              The limit is {MAX_DESCRIPTION_LENGTH.toLocaleString("en-US")}{" "}
              characters. Say what the skill does and when to use it, and move
              the rest below the frontmatter.
            </Problem>
          </dl>
        </SplitSection>

        <SplitSection id="limits" title="What a pass does not tell you">
          <p>
            A pass means that agents can read the file. It does not mean that
            the instructions work. Install the skill, start a new session and
            ask for the task in your own words. If the agent does not load the
            skill, add the words you used to the description.
          </p>
          <p>
            The validator reads one file. It does not check that the scripts and
            references named in it exist.
          </p>
        </SplitSection>

        <SplitSection id="next" title="When the file is ready">
          <ul className="list-disc space-y-2 pl-5 marker:text-brand">
            <li>
              <Link className={LINK} href="/guides/skill-md-format">
                The SKILL.md format
              </Link>{" "}
              explains every field, with examples.
            </li>
            <li>
              <Link className={LINK} href="/submit">
                Submit your repository
              </Link>{" "}
              to list its skills in this directory. It is free.
            </li>
            <li>
              <Link className={LINK} href="/agents">
                The API for agents
              </Link>{" "}
              lets an agent search the listed skills and read them.
            </li>
          </ul>
        </SplitSection>
      </main>

      <SiteFooter />
    </div>
  );
}
