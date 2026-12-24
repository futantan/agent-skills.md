import { Breadcrumbs } from "@/components/breadcrumbs";
import { CarbonAdSlot } from "@/components/carbon-ad";
import { JsonLd } from "@/components/json-ld";
import { PageTitle } from "@/components/page-intro";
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
  "font-display text-lg font-semibold tracking-tight text-foreground";

const SIDE_LINK =
  "text-foreground/80 underline decoration-line underline-offset-4 transition-colors hover:text-brand hover:decoration-brand/50";

// Body text of about 70 characters a line. Code blocks and tables bring their
// own styles (lib/guides-ui.tsx) and scroll sideways when they are too wide.
const PROSE =
  "prose prose-neutral max-w-none text-[1.0625rem] leading-[1.75] text-foreground/80 prose-headings:text-foreground prose-h2:mt-14 prose-h2:mb-5 prose-h2:scroll-mt-24 prose-h2:font-display prose-h2:text-3xl prose-h2:leading-tight prose-h2:font-semibold prose-h2:tracking-tight prose-p:my-5 prose-a:font-medium prose-a:text-foreground prose-a:decoration-brand/50 prose-a:underline-offset-4 hover:prose-a:text-brand prose-strong:text-foreground prose-code:rounded-md prose-code:bg-foreground/5 prose-code:px-1.5 prose-code:py-0.5 prose-code:font-mono prose-code:text-[0.85em] prose-code:font-normal prose-code:text-foreground prose-code:wrap-break-word prose-code:[font-variant-ligatures:none] prose-code:before:content-none prose-code:after:content-none prose-ol:my-5 prose-ul:my-5 prose-li:my-2 prose-li:marker:text-brand";

export default async function GuidePage({ params }: GuidePageProps) {
  const { slug } = await params;
  const guide = findGuide(slug);
  if (!guide) {
    notFound();
  }

  const path = guidePath(guide.slug);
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

      <main className="mx-auto container flex-1 px-4 py-6 sm:px-6 sm:py-8">
        <Breadcrumbs
          items={[
            { name: "Guides", path: GUIDES_PATH },
            { name: guide.title, path },
          ]}
        />

        <div className="lg:grid lg:grid-cols-[minmax(0,46rem)_23.5rem] lg:justify-between lg:gap-10">
          <article className="min-w-0">
            <header>
              <PageTitle>{guide.title}</PageTitle>
              <p className="mt-6 text-xl leading-8 text-foreground/80">
                {guide.summary}
              </p>
              <p className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-1 border-y border-line py-3 text-sm text-muted-foreground">
                <span>{guide.minutes} min read</span>
                <span>
                  Last reviewed{" "}
                  <time
                    className="font-medium text-foreground"
                    dateTime={GUIDES_REVIEWED}
                  >
                    {REVIEWED_LABEL}
                  </time>
                </span>
                <a
                  className="underline decoration-brand/50 underline-offset-4 transition-colors hover:text-brand"
                  href="#sources"
                >
                  Checked against {guide.sources.length} primary sources
                </a>
              </p>
            </header>

            <div className={PROSE}>
              {guide.sections.map((section) => (
                <section key={section.id} aria-labelledby={section.id}>
                  <h2 id={section.id}>{section.title}</h2>
                  {section.body}
                </section>
              ))}
            </div>

            <section
              aria-labelledby="sources"
              className="mt-14 border-t border-line pt-8"
            >
              <h2
                className="scroll-mt-24 font-display text-2xl font-semibold tracking-tight text-foreground"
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
                      className="w-5 shrink-0 leading-6 font-semibold text-brand tabular-nums"
                    >
                      {index + 1}
                    </span>
                    <span className="min-w-0">
                      <a
                        className="font-medium text-foreground underline decoration-brand/50 underline-offset-4 transition-colors hover:text-brand"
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
                className="font-display text-2xl font-semibold tracking-tight text-foreground"
                id="more-guides"
              >
                Keep reading
              </h2>
              <ul className="mt-4 grid gap-4 sm:grid-cols-2">
                {others.map((other) => (
                  <li key={other.slug}>
                    <Link
                      className="group flex h-full flex-col rounded-xl border border-line bg-card p-5 transition hover:border-brand hover:bg-card"
                      href={guidePath(other.slug)}
                    >
                      <span className="font-display text-xl leading-6 font-semibold tracking-tight text-foreground transition-colors group-hover:text-brand">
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
              <ol className="mt-4 space-y-2.5 border-l border-line text-sm leading-5">
                {[...guide.sections, { id: "sources", title: "Sources" }].map(
                  (section) => (
                    <li key={section.id}>
                      <a
                        className="-ml-px block border-l border-transparent pl-4 text-muted-foreground transition-colors hover:border-brand hover:text-foreground"
                        href={`#${section.id}`}
                      >
                        {section.title}
                      </a>
                    </li>
                  )
                )}
              </ol>
            </nav>

            <CarbonAdSlot />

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
      </main>

      <SiteFooter />
    </div>
  );
}
