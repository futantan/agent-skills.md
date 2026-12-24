import { IntentLink } from "@/components/intent-link";
import { Github } from "lucide-react";

const LINK_GROUPS = [
  {
    title: "Browse",
    links: [
      { label: "Skills", href: "/skills" },
      { label: "New Skills", href: "/skills/new" },
      { label: "Popular Skills", href: "/skills/popular" },
      { label: "Best Claude Skills", href: "/best-claude-skills" },
      { label: "Skill Names", href: "/skill" },
      { label: "Repositories", href: "/repos" },
      { label: "Authors", href: "/authors" },
      { label: "Tags", href: "/tags" },
      { label: "Categories", href: "/categories" },
      { label: "Collections", href: "/collections" },
    ],
  },
  {
    title: "Learn",
    links: [
      { label: "Guides", href: "/guides" },
      { label: "SKILL.md Validator", href: "/tools/skill-md-validator" },
      { label: "Methodology", href: "/methodology" },
      {
        label: "State of Agent Skills",
        href: "/reports/state-of-agent-skills",
      },
    ],
  },
  {
    title: "Site",
    links: [
      { label: "About", href: "/about" },
      { label: "Contact", href: "/contact" },
      { label: "API for Agents", href: "/agents" },
      { label: "Submit a Repository", href: "/submit" },
    ],
  },
];

export function SiteFooter() {
  return (
    <footer className="border-t border-line">
      <div className="container mx-auto px-4 py-12 sm:px-6">
        <div className="flex flex-col gap-10 lg:flex-row lg:items-start lg:justify-between lg:gap-16">
          <nav
            aria-label="Footer"
            className="grid grid-cols-2 gap-x-6 gap-y-10 sm:grid-cols-3 sm:gap-x-12 lg:gap-x-20"
          >
            {LINK_GROUPS.map(({ title, links }, index) => (
              // Below sm the longest group fills the left column, beside the
              // other two.
              <div
                key={title}
                className={index === 0 ? "row-span-2 sm:row-auto" : undefined}
              >
                <p
                  className="font-display text-base font-semibold tracking-tight text-foreground"
                  id={`footer-${title.toLowerCase()}`}
                >
                  {title}
                </p>
                <ul
                  aria-labelledby={`footer-${title.toLowerCase()}`}
                  className="mt-3 space-y-2.5 text-sm"
                >
                  {links.map(({ label, href }) => (
                    <li key={href}>
                      <IntentLink
                        className="text-foreground/75 transition-colors hover:text-brand"
                        href={href}
                      >
                        {label}
                      </IntentLink>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>

          <div className="flex flex-col items-start gap-4 lg:items-end">
            <a
              className="group flex items-center gap-3 rounded-xl border border-line bg-card px-4 py-2.5 text-sm font-semibold text-foreground transition-colors hover:border-brand"
              href="https://github.com/futantan/agent-skills.md"
              rel="noopener noreferrer"
              target="_blank"
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-ink text-ink-foreground">
                <Github className="h-4 w-4" />
              </span>
              <span className="flex flex-col leading-tight">
                <span className="text-xs font-normal text-muted-foreground">
                  Open Source
                </span>
                <span className="inline-flex items-center gap-2">
                  Star us on GitHub
                  <span className="text-brand transition group-hover:translate-x-0.5">
                    →
                  </span>
                </span>
              </span>
            </a>
            <p className="text-sm text-muted-foreground">
              Made with love by human beings using AI.
            </p>
          </div>
        </div>
      </div>
    </footer>
  );
}
