import { Breadcrumbs } from "@/components/breadcrumbs";
import { CarbonAdInCard } from "@/components/carbon-ad";
import { JsonLd } from "@/components/json-ld";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import {
  findGuide,
  guidePath,
  GUIDES,
  GUIDES_PATH,
  GUIDES_REVIEWED,
} from "@/lib/guides";
import { pageMetadata } from "@/lib/page-metadata";
import { absoluteUrl, siteConfig } from "@/lib/site-config";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

export const dynamicParams = false;

export function generateStaticParams() {
  return GUIDES.map((guide) => ({ slug: guide.slug }));
}

type GuidePageProps = {
  params: Promise<{ slug: string }>;
};

export async function generateMetadata({
  params,
}: GuidePageProps): Promise<Metadata> {
  const { slug } = await params;
  const guide = findGuide(slug);
  if (!guide) {
    return {};
  }
  const canonical = guidePath(guide.slug);
  return {
    ...pageMetadata({
      title: guide.metaTitle,
      description: guide.description,
      path: canonical,
      type: "article",
    }),
    alternates: { canonical },
  };
}

const REVIEWED_LABEL = new Intl.DateTimeFormat("en-US", {
  dateStyle: "long",
  timeZone: "UTC",
}).format(new Date(`${GUIDES_REVIEWED}T00:00:00Z`));

const DIRECTORY_LINKS = [
  { label: "Browse all skills", href: "/skills" },
  { label: "Repositories", href: "/repos" },
  { label: "Collections", href: "/collections" },
  { label: "How skills are chosen", href: "/methodology" },
  { label: "Submit a repository", href: "/submit" },
];

const SIDE_HEADING =
  "font-mono text-xs uppercase tracking-[0.3em] text-muted-foreground";

const SIDE_LINK =
  "text-muted-foreground underline-offset-4 transition-colors hover:text-primary hover:underline";

// Body text of about 70 characters a line. Code blocks and tables bring their
// own styles (lib/guides-ui.tsx) and scroll sideways when they are too wide.
const PROSE =
  "prose prose-neutral max-w-none text-[1.0625rem] leading-[1.75] text-foreground/80 [counter-reset:section] prose-headings:text-foreground prose-h2:mt-14 prose-h2:mb-5 prose-h2:scroll-mt-24 prose-h2:text-2xl prose-h2:font-semibold prose-h2:tracking-tight prose-p:my-5 prose-a:font-medium prose-a:text-foreground prose-a:decoration-primary/50 prose-a:underline-offset-4 hover:prose-a:text-primary prose-strong:text-foreground prose-code:rounded-md prose-code:bg-muted prose-code:px-1.5 prose-code:py-0.5 prose-code:font-mono prose-code:text-[0.85em] prose-code:font-normal prose-code:text-foreground prose-code:wrap-break-word prose-code:[font-variant-ligatures:none] prose-code:before:content-none prose-code:after:content-none prose-ol:my-5 prose-ul:my-5 prose-li:my-2 prose-li:marker:text-primary/70";

export default async function GuidePage({ params }: GuidePageProps) {
  const { slug } = await params;
  const guide = findGuide(slug);
  if (!guide) {
    notFound();
  }

  const path = guidePath(guide.slug);
  const position = GUIDES.indexOf(guide) + 1;
  const others = GUIDES.filter((other) => other.slug !== guide.slug);

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <SiteHeader />
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "Article",
          headline: guide.title,
          description: guide.description,
          url: absoluteUrl(path),
          mainEntityOfPage: absoluteUrl(path),
          datePublished: GUIDES_REVIEWED,
          dateModified: GUIDES_REVIEWED,
          inLanguage: "en",
          author: {
            "@type": "Organization",
            name: siteConfig.site.name,
            url: siteConfig.site.url,
          },
          publisher: {
            "@type": "Organization",
            name: siteConfig.site.name,
            url: siteConfig.site.url,
          },
          citation: guide.sources.map((source) => source.url),
        }}
      />

      <main className="relative flex-1">
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <div className="absolute inset-x-0 top-0 h-72 bg-[radial-gradient(circle_at_top,rgba(56,189,248,0.16),transparent_65%)]" />
        </div>

        <div className="relative mx-auto w-full max-w-[61rem] px-6 py-10 sm:py-14">
          <Breadcrumbs
            items={[
              { name: "Guides", path: GUIDES_PATH },
              { name: guide.title, path },
            ]}
          />

          <div className="lg:grid lg:grid-cols-[minmax(0,36rem)_18rem] lg:justify-between lg:gap-10">
            <article className="min-w-0">
              <header>
                <p className="font-mono text-xs uppercase tracking-[0.3em] text-muted-foreground">
                  Guide {String(position).padStart(2, "0")} · {guide.minutes}{" "}
                  min read
                </p>
                <h1 className="mt-4 text-3xl font-semibold tracking-tight text-balance text-foreground sm:text-5xl">
                  {guide.title}
                </h1>
                <p className="mt-5 text-lg leading-8 text-foreground/80">
                  {guide.summary}
                </p>
                <p className="mt-6 flex flex-wrap items-center gap-x-3 gap-y-1 border-y border-border/60 py-3 text-sm text-muted-foreground">
                  <span>
                    Last reviewed{" "}
                    <time
                      className="font-medium text-foreground"
                      dateTime={GUIDES_REVIEWED}
                    >
                      {REVIEWED_LABEL}
                    </time>
                  </span>
                  <span
                    aria-hidden="true"
                    className="hidden text-border sm:inline"
                  >
                    /
                  </span>
                  <a
                    className="underline decoration-primary/50 underline-offset-4 transition-colors hover:text-primary"
                    href="#sources"
                  >
                    Checked against {guide.sources.length} primary sources
                  </a>
                </p>
              </header>

              <div className={PROSE}>
                {guide.sections.map((section) => (
                  <section key={section.id} aria-labelledby={section.id}>
                    <h2
                      className="[counter-increment:section] before:mb-2 before:block before:font-mono before:text-xs before:font-normal before:tracking-[0.2em] before:text-primary before:content-[counter(section,decimal-leading-zero)]"
                      id={section.id}
                    >
                      {section.title}
                    </h2>
                    {section.body}
                  </section>
                ))}
              </div>

              <section
                aria-labelledby="sources"
                className="mt-14 rounded-2xl border border-border/60 bg-card/50 p-5 sm:p-6"
              >
                <h2
                  className="scroll-mt-24 text-lg font-semibold text-foreground"
                  id="sources"
                >
                  Sources
                </h2>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">
                  Every claim about a product on this page was checked against
                  these pages on {REVIEWED_LABEL}. Products change; if something
                  here is out of date, the source is right.
                </p>
                <ol className="mt-4 space-y-3 text-sm leading-6">
                  {guide.sources.map((source, index) => (
                    <li key={source.url} className="flex gap-3">
                      <span
                        aria-hidden="true"
                        className="w-5 shrink-0 font-mono text-xs leading-6 text-primary"
                      >
                        {String(index + 1).padStart(2, "0")}
                      </span>
                      <span className="min-w-0">
                        <a
                          className="font-medium text-foreground underline decoration-primary/50 underline-offset-4 transition-colors hover:text-primary"
                          href={source.url}
                          rel="noopener noreferrer"
                          target="_blank"
                        >
                          {source.title}
                        </a>
                        <span className="block font-mono text-xs break-all text-muted-foreground">
                          {source.url.replace("https://", "")}
                        </span>
                      </span>
                    </li>
                  ))}
                </ol>
              </section>

              <nav aria-labelledby="more-guides" className="mt-14">
                <h2
                  className="text-lg font-semibold text-foreground"
                  id="more-guides"
                >
                  Keep reading
                </h2>
                <ul className="mt-4 grid gap-4 sm:grid-cols-2">
                  {others.map((other) => (
                    <li key={other.slug}>
                      <Link
                        className="group flex h-full flex-col rounded-2xl border border-border/60 bg-card/50 p-5 transition hover:border-primary/50 hover:bg-card"
                        href={guidePath(other.slug)}
                      >
                        <span className="font-mono text-xs text-primary">
                          Guide{" "}
                          {String(GUIDES.indexOf(other) + 1).padStart(2, "0")}
                        </span>
                        <span className="mt-2 text-base font-semibold text-foreground transition-colors group-hover:text-primary">
                          {other.title}
                        </span>
                        <span className="mt-2 line-clamp-3 text-sm leading-6 text-muted-foreground">
                          {other.summary}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </nav>
            </article>

            <aside className="mt-14 flex flex-col gap-8 lg:sticky lg:top-24 lg:mt-0 lg:self-start">
              <nav aria-labelledby="on-this-page" className="hidden lg:block">
                <p className={SIDE_HEADING} id="on-this-page">
                  On this page
                </p>
                <ol className="mt-4 space-y-2.5 border-l border-border/60 text-sm leading-5">
                  {[...guide.sections, { id: "sources", title: "Sources" }].map(
                    (section) => (
                      <li key={section.id}>
                        <a
                          className="-ml-px block border-l border-transparent pl-4 text-muted-foreground transition-colors hover:border-primary hover:text-foreground"
                          href={`#${section.id}`}
                        >
                          {section.title}
                        </a>
                      </li>
                    )
                  )}
                </ol>
              </nav>

              <CarbonAdInCard />

              <nav aria-labelledby="in-the-directory">
                <p className={SIDE_HEADING} id="in-the-directory">
                  In the directory
                </p>
                <ul className="mt-4 space-y-2.5 text-sm leading-5">
                  {DIRECTORY_LINKS.map((link) => (
                    <li key={link.href}>
                      <Link className={SIDE_LINK} href={link.href}>
                        {link.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </nav>
            </aside>
          </div>
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
