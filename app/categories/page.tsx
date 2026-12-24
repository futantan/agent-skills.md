import { JsonLd } from "@/components/json-ld";
import { PageIntro } from "@/components/page-intro";
import { PaginationNav } from "@/components/pagination-nav";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { TermList } from "@/components/term-list";
import { fetchCategoriesIndex } from "@/lib/browse-queries";
import { hubMetadata, NOINDEX } from "@/lib/page-metadata";
import { absoluteUrl } from "@/lib/site-config";
import { parseHubPage } from "@/lib/skill-seo";
import { DEFAULT_PAGE_SIZE } from "@/lib/skills-pagination";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

export const revalidate = 300;

const DESCRIPTION =
  "Browse Agent Skills categories to explore curated collections, from automation to research and beyond.";

const categoriesPath = (page: number) =>
  page > 1 ? `/categories?page=${page}` : "/categories";

type CategoriesPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export async function generateMetadata({
  searchParams,
}: CategoriesPageProps): Promise<Metadata> {
  const page = parseHubPage((await searchParams).page);
  const metadata = hubMetadata({
    title: "Agent Skills Categories",
    description: DESCRIPTION,
    page,
    buildPath: categoriesPath,
  });
  if (!page) {
    return metadata;
  }

  // Categories with indexable skills come first. A page past them leads only
  // to noindex pages, so it is noindex itself, without a canonical.
  const categories = await fetchCategoriesIndex();
  const startIndex = (page - 1) * DEFAULT_PAGE_SIZE;
  return categories
    .slice(startIndex, startIndex + DEFAULT_PAGE_SIZE)
    .some((category) => category.indexableCount > 0)
    ? metadata
    : { ...metadata, alternates: undefined, robots: NOINDEX };
}

export default async function CategoriesPage({
  searchParams,
}: CategoriesPageProps) {
  const currentPage = parseHubPage((await searchParams).page);
  if (!currentPage) {
    notFound();
  }

  const categories = await fetchCategoriesIndex();
  const totalCategories = categories.length;
  const totalPages = Math.max(
    1,
    Math.ceil(totalCategories / DEFAULT_PAGE_SIZE)
  );
  if (currentPage > totalPages) {
    notFound();
  }

  const startIndex = (currentPage - 1) * DEFAULT_PAGE_SIZE;
  const pagedCategories = categories.slice(
    startIndex,
    startIndex + DEFAULT_PAGE_SIZE
  );
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: "Agent Skills Categories",
    description:
      "Browse Agent Skills categories to explore curated collections.",
    url: absoluteUrl("/categories"),
    mainEntity: {
      "@type": "ItemList",
      itemListElement: pagedCategories.map((category, index) => ({
        "@type": "ListItem",
        position: startIndex + index + 1,
        name: category.name,
        url: absoluteUrl(`/categories/${encodeURIComponent(category.name)}`),
      })),
    },
  };

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <SiteHeader />

      <main className="mx-auto container flex-1 px-4 py-8 sm:px-6 sm:py-10">
        <JsonLd data={jsonLd} />
        <PageIntro
          meta={`${totalCategories.toLocaleString("en-US")} categories`}
          title="Explore Agent Skills by category"
        >
          <p>
            A category is the one an author names in the frontmatter of a
            SKILL.md, and most skills name none. Categories with the most skills
            that have a full page here come first.
          </p>
        </PageIntro>

        {totalCategories === 0 ? (
          <p className="mt-10 border-t border-line pt-6 text-muted-foreground">
            No categories have been indexed yet.
          </p>
        ) : (
          <>
            <TermList
              buildHref={(name) => `/categories/${encodeURIComponent(name)}`}
              terms={pagedCategories}
            />
            <PaginationNav
              buildHref={categoriesPath}
              currentPage={currentPage}
              totalItems={totalCategories}
              totalPages={totalPages}
            />
          </>
        )}
      </main>

      <SiteFooter />
    </div>
  );
}
