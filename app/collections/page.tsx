import { IntentLink } from "@/components/intent-link";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { JsonLd } from "@/components/json-ld";
import { PageIntro } from "@/components/page-intro";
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

const NAMES_SHOWN = 4;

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

      <main className="mx-auto container flex-1 px-4 py-8 sm:px-6 sm:py-10">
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

        <PageIntro title="Claude and agent skills by topic">
          <p>
            Each collection gathers the skills the directory lists for one kind
            of work and compares them in one table: repository, stars, the size
            of the SKILL.md, license and how many repositories carry a copy.
            Each list is built by matching rules whose results we read and
            correct by hand, not from tags anyone can set.
          </p>
        </PageIntro>

        <ul className="mt-10 border-b border-line">
          {collections.map(({ collection, skills }) => (
            <li key={collection.slug} className="border-t border-line">
              <IntentLink
                className="group grid gap-x-10 gap-y-2 py-6 transition-colors hover:bg-card focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand md:grid-cols-[17rem_minmax(0,1fr)_auto] md:items-baseline md:px-1"
                href={collectionPath(collection.slug)}
              >
                <span className="font-display text-2xl leading-tight font-semibold tracking-tight text-foreground transition-colors group-hover:text-brand">
                  {collection.name}
                </span>
                <span className="min-w-0">
                  <span className="block text-base leading-6 text-foreground/80">
                    {collection.heading}
                  </span>
                  <span className="mt-1 block truncate text-[13px] text-muted-foreground">
                    {skills
                      .slice(0, NAMES_SHOWN)
                      .map(({ name }) => name)
                      .join(", ")}
                  </span>
                </span>
                <span className="text-[13px] text-muted-foreground tabular-nums">
                  {skills.length} skills{" "}
                  <span
                    aria-hidden="true"
                    className="ml-2 inline-block text-brand transition-transform group-hover:translate-x-0.5"
                  >
                    →
                  </span>
                </span>
              </IntentLink>
            </li>
          ))}
        </ul>

        <p className="mt-10 text-sm leading-6 text-muted-foreground">
          Looking for something else?{" "}
          <Link
            className="font-semibold text-foreground underline decoration-brand/50 underline-offset-4 transition hover:text-brand"
            href="/skills"
          >
            Browse every skill
          </Link>{" "}
          ranked by stars, or{" "}
          <Link
            className="font-semibold text-foreground underline decoration-brand/50 underline-offset-4 transition hover:text-brand"
            href="/repos"
          >
            browse by repository
          </Link>
          .
        </p>
      </main>

      <SiteFooter />
    </div>
  );
}
