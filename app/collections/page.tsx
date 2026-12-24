import { IntentLink } from "@/components/intent-link";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { JsonLd } from "@/components/json-ld";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { fetchCollections } from "@/lib/collection-queries";
import {
  COLLECTION_MIN_SKILLS,
  collectionPath,
  COLLECTIONS_PATH,
} from "@/lib/collections";
import { pageMetadata } from "@/lib/page-metadata";
import { itemListJsonLd } from "@/lib/structured-data";
import type { Metadata } from "next";
import Link from "next/link";

// The counts read the database, which the production build cannot reach.
export const dynamic = "force-dynamic";

const DESCRIPTION =
  "Agent skills grouped by topic: trading, design, marketing, academic research, 3D, documents, video, writing, game development and security, each compared in one table.";

const NAMES_SHOWN = 3;

export const metadata: Metadata = {
  ...pageMetadata({
    title: "Agent Skill Collections by Topic",
    description: DESCRIPTION,
    path: COLLECTIONS_PATH,
  }),
  alternates: { canonical: COLLECTIONS_PATH },
};

export default async function CollectionsPage() {
  const collections = (await fetchCollections()).filter(
    ({ skills }) => skills.length >= COLLECTION_MIN_SKILLS
  );

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <SiteHeader />

      <main className="relative flex-1">
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <div className="absolute inset-x-0 top-0 h-72 bg-[radial-gradient(circle_at_top,rgba(56,189,248,0.16),transparent_65%)]" />
        </div>

        <div className="relative mx-auto container px-4 py-8 sm:px-6 sm:py-14">
          <Breadcrumbs
            items={[{ name: "collections", path: COLLECTIONS_PATH }]}
          />
          <JsonLd
            data={itemListJsonLd(
              collections.map(({ collection }) => ({
                name: collection.heading,
                path: collectionPath(collection.slug),
              }))
            )}
          />

          <div className="max-w-3xl">
            <p className="font-mono text-xs uppercase tracking-[0.3em] text-muted-foreground">
              Collections
            </p>
            <h1 className="mt-4 text-3xl font-semibold tracking-tight text-balance text-foreground sm:text-5xl">
              Claude and agent skills by topic
            </h1>
            <p className="mt-4 text-sm leading-6 text-muted-foreground sm:text-base sm:leading-7">
              Each collection gathers the skills the directory lists for one
              kind of work and compares them in one table: repository, stars,
              the size of the SKILL.md, license and how many repositories carry
              a copy. Each list is built by matching rules whose results we read
              and correct by hand, not from tags anyone can set.
            </p>
          </div>

          <ul className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {collections.map(({ collection, skills }, index) => (
              <li key={collection.slug} className="min-w-0">
                <IntentLink
                  className="group flex h-full flex-col rounded-2xl border border-border/40 bg-card/50 p-5 transition hover:border-border hover:bg-card hover:shadow-lg hover:shadow-primary/5"
                  href={collectionPath(collection.slug)}
                >
                  <span className="flex items-baseline justify-between gap-4 font-mono text-xs text-muted-foreground">
                    <span>{String(index + 1).padStart(2, "0")}</span>
                    <span>{skills.length} skills</span>
                  </span>
                  <span className="mt-3 block text-xl font-semibold text-foreground transition-colors group-hover:text-primary">
                    {collection.name}
                  </span>
                  <span className="mt-2 block text-sm leading-6 text-muted-foreground">
                    {collection.heading}
                  </span>
                  <span className="mt-auto block pt-4">
                    <span className="block truncate border-t border-border/40 pt-3 font-mono text-xs text-muted-foreground">
                      {skills
                        .slice(0, NAMES_SHOWN)
                        .map(({ name }) => name)
                        .join(" · ")}
                    </span>
                  </span>
                </IntentLink>
              </li>
            ))}
          </ul>

          <p className="mt-10 text-sm leading-6 text-muted-foreground">
            Looking for something else?{" "}
            <Link
              className="font-semibold text-foreground underline decoration-primary/40 underline-offset-4 transition hover:text-primary"
              href="/skills"
            >
              Browse every skill
            </Link>{" "}
            ranked by stars, or{" "}
            <Link
              className="font-semibold text-foreground underline decoration-primary/40 underline-offset-4 transition hover:text-primary"
              href="/repos"
            >
              browse by repository
            </Link>
            .
          </p>
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
