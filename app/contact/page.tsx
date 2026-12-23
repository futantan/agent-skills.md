import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { pageMetadata } from "@/lib/page-metadata";
import { siteConfig } from "@/lib/site-config";
import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";

const DESCRIPTION =
  "How to reach Agent-Skills.md: open a GitHub issue for a correction, a skill or repository to remove, a bug or a suggestion, and use the submit page to add a repository.";

export const metadata: Metadata = {
  ...pageMetadata({
    title: "Contact",
    description: DESCRIPTION,
    path: "/contact",
  }),
  alternates: { canonical: "/contact" },
};

const ISSUES_URL = "https://github.com/futantan/agent-skills.md/issues";

function newIssueUrl(title: string) {
  return `${ISSUES_URL}/new?title=${encodeURIComponent(title)}`;
}

const LINK =
  "font-semibold text-foreground underline decoration-primary/40 underline-offset-4 transition hover:text-primary";
const ACTION =
  "inline-flex items-center gap-2 text-sm font-semibold text-foreground transition hover:text-primary";

type Route = {
  reason: string;
  detail: ReactNode;
  action: { label: string; href: string; external: boolean };
};

const ROUTES: Route[] = [
  {
    reason: "Add a repository",
    detail:
      "Paste its GitHub link into the submit form. Its skills are added automatically, and no issue is needed.",
    action: { label: "Open the submit page", href: "/submit", external: false },
  },
  {
    reason: "Remove a skill or a repository",
    detail:
      "If you are the author and do not want your work listed here, or you have found a skill that should not be listed, open an issue that names the repository or links to the skill page.",
    action: {
      label: "Open a removal issue",
      href: newIssueUrl("Remove: owner/repo"),
      external: true,
    },
  },
  {
    reason: "Refresh a repository that is out of date",
    detail: (
      <>
        Submitting the repository again at{" "}
        <Link className={LINK} href="/submit">
          /submit
        </Link>{" "}
        reads its list of skills again at once. If a page still shows an old
        SKILL.md afterwards, open an issue.
      </>
    ),
    action: {
      label: "Open a re-sync issue",
      href: newIssueUrl("Re-sync: owner/repo"),
      external: true,
    },
  },
  {
    reason: "Correct something on a page",
    detail:
      "A skill's name and description are read from the frontmatter of its SKILL.md, so a change made there reaches the site at the next sync. For anything else that is wrong, open an issue with a link to the page.",
    action: {
      label: "Open a correction issue",
      href: newIssueUrl("Correction: "),
      external: true,
    },
  },
  {
    reason: "Report a bug",
    detail:
      "Say which page it happened on, what you did and what you expected to see.",
    action: {
      label: "Open a bug issue",
      href: newIssueUrl("Bug: "),
      external: true,
    },
  },
  {
    reason: "Suggest something",
    detail:
      "Ideas for the site and the API are welcome, and so are pull requests.",
    action: {
      label: "Open a suggestion issue",
      href: newIssueUrl("Suggestion: "),
      external: true,
    },
  },
];

export default function ContactPage() {
  return (
    <div className="min-h-screen bg-background flex flex-col">
      <SiteHeader />

      <main className="relative flex-1">
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <div className="absolute inset-x-0 top-0 h-72 bg-[radial-gradient(circle_at_top,rgba(56,189,248,0.16),transparent_65%)]" />
        </div>

        <div className="relative mx-auto w-full max-w-3xl px-6 py-14 sm:py-20">
          <p className="font-mono text-xs uppercase tracking-[0.3em] text-muted-foreground">
            Contact
          </p>
          <h1 className="mt-4 text-3xl font-semibold tracking-tight text-foreground sm:text-5xl">
            Contact {siteConfig.site.name}
          </h1>
          <p className="mt-4 text-base leading-7 text-muted-foreground">
            The site has no email address and no contact form. It is run in the
            open on GitHub, and requests go through{" "}
            <a
              className={LINK}
              href={ISSUES_URL}
              rel="noopener noreferrer"
              target="_blank"
            >
              the project&apos;s issues
            </a>
            , where the maintainer reads them and the answer stays public.
            Opening an issue needs a GitHub account.
          </p>

          <ul className="mt-12 border-b border-border/60">
            {ROUTES.map(({ reason, detail, action }) => (
              <li
                key={reason}
                className="border-t border-border/60 py-7 sm:grid sm:grid-cols-[13rem_minmax(0,1fr)] sm:gap-8"
              >
                <h2 className="text-lg font-semibold leading-7 text-foreground">
                  {reason}
                </h2>
                <div className="mt-2 sm:mt-0">
                  <p className="text-base leading-7 text-foreground/75">
                    {detail}
                  </p>
                  <p className="mt-3">
                    {action.external ? (
                      <a
                        className={ACTION}
                        href={action.href}
                        rel="noopener noreferrer"
                        target="_blank"
                      >
                        {action.label}
                        <span className="text-primary">→</span>
                      </a>
                    ) : (
                      <Link className={ACTION} href={action.href}>
                        {action.label}
                        <span className="text-primary">→</span>
                      </Link>
                    )}
                  </p>
                </div>
              </li>
            ))}
          </ul>

          <p className="mt-8 text-sm leading-6 text-muted-foreground">
            Who runs the site and how it works is on the{" "}
            <Link className={LINK} href="/about">
              about page
            </Link>
            .
          </p>
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
