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

      <main className="relative flex-1">
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <div className="absolute inset-x-0 top-0 h-72 bg-[radial-gradient(circle_at_top,rgba(56,189,248,0.16),transparent_65%)]" />
        </div>

        <div className="relative mx-auto w-full max-w-3xl px-6 py-14 sm:py-20">
          <p className="font-mono text-xs uppercase tracking-[0.3em] text-muted-foreground">
            Guides
          </p>
          <h1 className="mt-4 text-3xl font-semibold tracking-tight text-foreground sm:text-5xl">
            Agent Skills, explained
          </h1>
          <p className="mt-4 max-w-[38rem] text-base leading-7 text-muted-foreground">
            What a skill is, how to install one, and when to reach for a skill
            instead of an MCP server. Each guide is checked against the
            specification and each product’s own documentation, and lists its
            sources.
          </p>
          <p className="mt-3 text-sm text-muted-foreground">
            Last reviewed{" "}
            <time
              className="font-medium text-foreground"
              dateTime={GUIDES_REVIEWED}
            >
              {REVIEWED_LABEL}
            </time>
          </p>

          <ol className="mt-12 border-t border-border/60">
            {GUIDES.map((guide, index) => (
              <li key={guide.slug} className="border-b border-border/60">
                <article className="group relative flex gap-4 py-8">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-primary/40 bg-primary/10 text-xs font-semibold text-primary">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <div className="min-w-0 flex-1">
                    <h2 className="text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
                      <Link
                        className="transition-colors after:absolute after:inset-0 group-hover:text-primary"
                        href={guidePath(guide.slug)}
                      >
                        {guide.title}
                      </Link>
                    </h2>
                    <p className="mt-3 max-w-[38rem] text-base leading-7 text-muted-foreground">
                      {guide.summary}
                    </p>
                    <p className="mt-4 font-mono text-xs text-muted-foreground">
                      {guide.minutes} min read · {guide.sections.length}{" "}
                      sections · {guide.sources.length} sources
                      <span
                        aria-hidden="true"
                        className="ml-3 text-primary transition-transform group-hover:translate-x-0.5 inline-block"
                      >
                        →
                      </span>
                    </p>
                  </div>
                </article>
              </li>
            ))}
          </ol>

          <section
            aria-labelledby="then-the-directory"
            className="mt-14 rounded-2xl border border-border/40 bg-card/50 p-6"
          >
            <h2
              className="text-lg font-semibold text-foreground"
              id="then-the-directory"
            >
              Then use the directory
            </h2>
            <ul className="mt-4 grid gap-x-8 gap-y-5 sm:grid-cols-2">
              {DIRECTORY_LINKS.map((link) => (
                <li key={link.href}>
                  <Link
                    className="font-semibold text-foreground underline decoration-primary/40 underline-offset-4 transition hover:text-primary"
                    href={link.href}
                  >
                    {link.label}
                  </Link>
                  <p className="mt-1 text-sm leading-6 text-muted-foreground">
                    {link.text}
                  </p>
                </li>
              ))}
            </ul>
            <p className="mt-6 text-sm leading-6 text-muted-foreground">
              Maintain skills that are not listed?{" "}
              <Link
                className="font-semibold text-foreground underline decoration-primary/40 underline-offset-4 transition hover:text-primary"
                href="/submit"
              >
                Submit the repository
              </Link>
              .
            </p>
          </section>
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
