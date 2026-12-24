import { Breadcrumbs } from "@/components/breadcrumbs";
import { PageTitle } from "@/components/page-intro";
import { PaginationNav } from "@/components/pagination-nav";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { SkillCard } from "@/components/skill-card";
import {
  fetchCategorySkillsPage,
  fetchCategorySummary,
} from "@/lib/browse-queries";
import { NOINDEX, pageMetadata } from "@/lib/page-metadata";
import { DEFAULT_PAGE_SIZE } from "@/lib/skills-pagination";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

export const revalidate = 300;

type CategoryPageProps = {
  params: Promise<{ category: string }>;
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
};

export async function generateMetadata({
  params,
}: CategoryPageProps): Promise<Metadata> {
  const { category } = await params;
  const decodedCategory = decodeURIComponent(category);
  const summary = await fetchCategorySummary(decodedCategory);
  const description = summary.totalCount
    ? `Explore ${summary.totalCount} Agent Skills in the ${decodedCategory} category.`
    : "Discover production-ready AI skills shared by the community.";

  return {
    ...pageMetadata({
      title: decodedCategory,
      description,
      path: `/categories/${encodeURIComponent(decodedCategory)}`,
    }),
    robots: NOINDEX,
  };
}

export default async function CategoryPage({
  params,
  searchParams,
}: CategoryPageProps) {
  const { category } = await params;
  const decodedCategory = decodeURIComponent(category);
  const resolvedSearchParams = await searchParams;
  const pageParam =
    typeof resolvedSearchParams?.page === "string"
      ? resolvedSearchParams.page
      : "";
  const parsedPage = Number.parseInt(pageParam, 10);
  const page = Number.isFinite(parsedPage) && parsedPage > 0 ? parsedPage : 1;

  const summary = await fetchCategorySummary(decodedCategory);

  if (!summary.totalCount) {
    notFound();
  }

  const totalPages = Math.max(
    1,
    Math.ceil(summary.totalCount / DEFAULT_PAGE_SIZE)
  );
  const currentPage = Math.min(page, totalPages);
  const skillsPage = await fetchCategorySkillsPage({
    category: decodedCategory,
    indexableCount: summary.indexableCount,
    page: currentPage,
    pageSize: DEFAULT_PAGE_SIZE,
  });
  const buildPageHref = (value: number) =>
    value > 1
      ? `/categories/${encodeURIComponent(decodedCategory)}?page=${value}`
      : `/categories/${encodeURIComponent(decodedCategory)}`;

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <SiteHeader />

      <main className="mx-auto container flex-1 px-4 py-8 sm:px-6 sm:py-10">
        <Breadcrumbs
          items={[
            { name: "categories", path: "/categories" },
            { name: decodedCategory, path: buildPageHref(1) },
          ]}
        />
        <PageTitle>
          Agent Skills in category:{" "}
          <span className="text-brand">{decodedCategory}</span>
        </PageTitle>
        <p className="mt-4 text-base leading-7 text-foreground/80">
          {summary.totalCount.toLocaleString("en-US")}{" "}
          {summary.totalCount === 1 ? "skill" : "skills"} with this category.
          For skills compared side by side, see the{" "}
          <Link
            className="font-semibold text-foreground underline decoration-brand/50 underline-offset-4 transition-colors hover:text-brand"
            href="/collections"
          >
            collections by topic
          </Link>
          .
        </p>

        <div className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {skillsPage.items.map((skill) => (
            <SkillCard key={skill.id} skill={skill} />
          ))}
        </div>
        <PaginationNav
          buildHref={buildPageHref}
          currentPage={currentPage}
          totalItems={summary.totalCount}
          totalPages={totalPages}
        />
      </main>

      <SiteFooter />
    </div>
  );
}
