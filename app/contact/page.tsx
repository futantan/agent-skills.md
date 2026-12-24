import { PageIntro } from "@/components/page-intro";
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
  "font-semibold text-foreground underline decoration-brand/50 underline-offset-4 transition hover:text-brand";
const ACTION =
  "inline-flex items-center gap-2 text-[15px] leading-7 font-semibold text-foreground transition-colors hover:text-brand";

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

      <main className="mx-auto container flex-1 px-4 py-8 sm:px-6 sm:py-10">
        <PageIntro
          title={
            <>
              Contact{" "}
              <span className="whitespace-nowrap">{siteConfig.site.name}</span>
            </>
          }
        >
          <p>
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
        </PageIntro>

        <ul className="mt-10 border-b border-line">
          {ROUTES.map(({ reason, detail, action }) => (
            <li
              key={reason}
              className="grid gap-x-10 gap-y-2 border-t border-line py-7 lg:grid-cols-[20rem_minmax(0,1fr)_14rem]"
            >
              <h2 className="font-display text-xl leading-7 font-semibold tracking-tight text-foreground">
                {reason}
              </h2>
              <p className="max-w-[68ch] text-base leading-7 text-foreground/80">
                {detail}
              </p>
              <p className="lg:text-right">
                {action.external ? (
                  <a
                    className={ACTION}
                    href={action.href}
                    rel="noopener noreferrer"
                    target="_blank"
                  >
                    {action.label}
                    <span className="text-brand">→</span>
                  </a>
                ) : (
                  <Link className={ACTION} href={action.href}>
                    {action.label}
                    <span className="text-brand">→</span>
                  </Link>
                )}
              </p>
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
      </main>

      <SiteFooter />
    </div>
  );
}
