import { Github } from "lucide-react";
import Link from "next/link";

const LINK_GROUPS = [
  {
    title: "Browse",
    links: [
      { label: "Skills", href: "/skills" },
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
    <footer className="border-t border-border/40">
      <div className="container mx-auto px-6 py-12">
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
                  className="font-mono text-xs uppercase tracking-[0.3em] text-muted-foreground"
                  id={`footer-${title.toLowerCase()}`}
                >
                  {title}
                </p>
                <ul
                  aria-labelledby={`footer-${title.toLowerCase()}`}
                  className="mt-4 space-y-3 text-sm"
                >
                  {links.map(({ label, href }) => (
                    <li key={href}>
                      <Link
                        className="font-medium text-foreground transition hover:text-primary"
                        href={href}
                      >
                        {label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>

          <div className="flex flex-col items-start gap-4 lg:items-end">
            <a
              className="group flex items-center gap-3 rounded-full border border-border/40 bg-background/60 px-4 py-2 text-sm font-semibold text-foreground shadow-sm shadow-primary/10 transition hover:border-primary/50 hover:bg-background hover:shadow-md hover:shadow-primary/20"
              href="https://github.com/futantan/agent-skills.md"
              rel="noopener noreferrer"
              target="_blank"
            >
              <span className="flex h-8 w-8 items-center justify-center rounded-full border border-primary/40 bg-primary/10 text-primary">
                <Github className="h-4 w-4" />
              </span>
              <span className="flex flex-col leading-tight">
                <span className="text-[0.7rem] uppercase tracking-[0.2em] text-muted-foreground">
                  Open Source
                </span>
                <span className="inline-flex items-center gap-2">
                  Star us on GitHub
                  <span className="text-primary transition group-hover:translate-x-0.5">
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
