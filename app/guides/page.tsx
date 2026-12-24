import { PageIntro } from "@/components/page-intro";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { guidePath, GUIDES, GUIDES_PATH, GUIDES_REVIEWED } from "@/lib/guides";
import { pageMetadata } from "@/lib/page-metadata";
import type { Metadata } from "next";
import Link from "next/link";

const DESCRIPTION =
  "Three plain guides to Agent Skills: what a SKILL.md is, how to install skills in Claude Code, Codex and Cursor, and how skills differ from MCP. Checked against each product's documentation.";

export const metadata: Metadata = {
  ...pageMetadata({
    title: "Agent Skills Guides: What They Are, Installing, Skills vs MCP",
    description: DESCRIPTION,
    path: GUIDES_PATH,
  }),
  alternates: { canonical: GUIDES_PATH },
};

const REVIEWED_LABEL = new Intl.DateTimeFormat("en-US", {
  dateStyle: "long",
  timeZone: "UTC",
}).format(new Date(`${GUIDES_REVIEWED}T00:00:00Z`));

const LINK =
  "font-semibold text-foreground underline decoration-brand/50 underline-offset-4 transition-colors hover:text-brand";

const DIRECTORY_LINKS = [
  {
    label: "Browse skills",
    href: "/skills",
    text: "Each skill with its SKILL.md and its install command.",
  },
  {
    label: "Repositories",
    href: "/repos",
    text: "The GitHub repositories the skills come from.",
  },
  {
    label: "Collections",
    href: "/collections",
    text: "Skills grouped by what they are for.",
  },
  {
    label: "Methodology",
    href: "/methodology",
    text: "How skills are found and which ones get a page.",
  },
];

export default function GuidesPage() {
  return (
    <div className="min-h-screen bg-background flex flex-col">
      <SiteHeader />

      <main className="mx-auto container flex-1 px-4 py-8 sm:px-6 sm:py-10">
        <PageIntro
          meta={
            <>
              Last reviewed{" "}
              <time dateTime={GUIDES_REVIEWED}>{REVIEWED_LABEL}</time>
            </>
          }
          title="Agent Skills, explained"
        >
          <p>
            What a skill is, how to install one, and when to reach for a skill
            instead of an MCP server. Each guide is checked against the
            specification and each product’s own documentation, and lists its
            sources.
          </p>
        </PageIntro>

        <ol className="mt-10 border-b border-line">
          {GUIDES.map((guide) => (
            <li key={guide.slug} className="border-t border-line">
              <article className="group relative grid gap-x-10 gap-y-3 py-9 lg:grid-cols-2 lg:py-11">
                <div>
                  <h2 className="font-display text-3xl leading-tight font-semibold tracking-tight text-balance text-foreground sm:text-4xl">
                    <Link
                      className="transition-colors after:absolute after:inset-0 group-hover:text-brand"
                      href={guidePath(guide.slug)}
                    >
                      {guide.title}
                    </Link>
                  </h2>
                  <p className="mt-3 text-sm text-muted-foreground">
                    {guide.minutes} min read, {guide.sources.length} sources
                  </p>
                </div>
                <p className="max-w-[68ch] text-[17px] leading-7 text-foreground/80">
                  {guide.summary}
                </p>
              </article>
            </li>
          ))}
        </ol>

        <section aria-labelledby="then-the-directory" className="pt-14 pb-6">
          <h2
            className="font-display text-2xl font-semibold tracking-tight text-foreground"
            id="then-the-directory"
          >
            Then use the directory
          </h2>
          <ul className="mt-5 grid gap-x-10 gap-y-6 sm:grid-cols-2 lg:grid-cols-4">
            {DIRECTORY_LINKS.map((link) => (
              <li key={link.href}>
                <Link className={LINK} href={link.href}>
                  {link.label}
                </Link>
                <p className="mt-1.5 text-[15px] leading-6 text-foreground/75">
                  {link.text}
                </p>
              </li>
            ))}
          </ul>
          <p className="mt-8 text-sm leading-6 text-muted-foreground">
            Maintain skills that are not listed?{" "}
            <Link className={LINK} href="/submit">
              Submit the repository
            </Link>
            .
          </p>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
