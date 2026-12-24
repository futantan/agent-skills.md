import { JsonLd } from "@/components/json-ld";
import { PageIntro } from "@/components/page-intro";
import { PaginationNav } from "@/components/pagination-nav";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { TermList } from "@/components/term-list";
import { fetchTagsIndex } from "@/lib/browse-queries";
import { hubMetadata, NOINDEX } from "@/lib/page-metadata";
import { absoluteUrl } from "@/lib/site-config";
import { parseHubPage } from "@/lib/skill-seo";
import { DEFAULT_PAGE_SIZE } from "@/lib/skills-pagination";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

export const revalidate = 300;

const DESCRIPTION =
  "Browse all Agent Skills tags to find Agent Skills collections by topic, from automation to research and beyond.";

const tagsPath = (page: number) => (page > 1 ? `/tags?page=${page}` : "/tags");

type TagsPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export async function generateMetadata({
  searchParams,
}: TagsPageProps): Promise<Metadata> {
  const page = parseHubPage((await searchParams).page);
  const metadata = hubMetadata({
    title: "Agent Skills Tags",
    description: DESCRIPTION,
    page,
    buildPath: tagsPath,
  });
  if (!page) {
    return metadata;
  }

  // Tags with indexable skills come first. A page past them leads only to
  // noindex pages, so it is noindex itself, without a canonical.
  const tags = await fetchTagsIndex();
  const startIndex = (page - 1) * DEFAULT_PAGE_SIZE;
  return tags
    .slice(startIndex, startIndex + DEFAULT_PAGE_SIZE)
    .some((tag) => tag.indexableCount > 0)
    ? metadata
    : { ...metadata, alternates: undefined, robots: NOINDEX };
}

export default async function TagsPage({ searchParams }: TagsPageProps) {
  const currentPage = parseHubPage((await searchParams).page);
  if (!currentPage) {
    notFound();
  }

  const tags = await fetchTagsIndex();
  const totalTags = tags.length;
  const totalPages = Math.max(1, Math.ceil(totalTags / DEFAULT_PAGE_SIZE));
  if (currentPage > totalPages) {
    notFound();
  }

  const startIndex = (currentPage - 1) * DEFAULT_PAGE_SIZE;
  const pagedTags = tags.slice(startIndex, startIndex + DEFAULT_PAGE_SIZE);
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: "Agent Skills Tags",
    description:
      "Browse all Agent Skills tags to find Agent Skills collections by topic.",
    url: absoluteUrl("/tags"),
    mainEntity: {
      "@type": "ItemList",
      itemListElement: pagedTags.map((tag, index) => ({
        "@type": "ListItem",
        position: startIndex + index + 1,
        name: tag.name,
        url: absoluteUrl(`/tags/${encodeURIComponent(tag.name)}`),
      })),
    },
  };

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <SiteHeader />

      <main className="mx-auto container flex-1 px-4 py-8 sm:px-6 sm:py-10">
        <JsonLd data={jsonLd} />
        <PageIntro
          meta={`${totalTags.toLocaleString("en-US")} tags`}
          title="Explore Agent Skills by tags"
        >
          <p>
            Tags are the words authors put in the frontmatter of a SKILL.md, so
            most skills have none. Tags that lead to the most skills with a full
            page here come first.
          </p>
        </PageIntro>

        {totalTags === 0 ? (
          <p className="mt-10 border-t border-line pt-6 text-muted-foreground">
            No tags have been indexed yet.
          </p>
        ) : (
          <>
            <TermList
              buildHref={(name) => `/tags/${encodeURIComponent(name)}`}
              terms={pagedTags}
            />
            <PaginationNav
              buildHref={tagsPath}
              currentPage={currentPage}
              totalItems={totalTags}
              totalPages={totalPages}
            />
          </>
        )}
      </main>

      <SiteFooter />
    </div>
  );
}
