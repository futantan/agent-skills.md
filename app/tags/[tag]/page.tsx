import { Breadcrumbs } from "@/components/breadcrumbs";
import { PageTitle } from "@/components/page-intro";
import { PaginationNav } from "@/components/pagination-nav";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { SkillCard } from "@/components/skill-card";
import { fetchTagSkillsPage, fetchTagSummary } from "@/lib/browse-queries";
import { NOINDEX, pageMetadata } from "@/lib/page-metadata";
import { DEFAULT_PAGE_SIZE } from "@/lib/skills-pagination";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

export const revalidate = 300;

type TagPageProps = {
  params: Promise<{ tag: string }>;
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
};

export async function generateMetadata({
  params,
}: TagPageProps): Promise<Metadata> {
  const { tag } = await params;
  const decodedTag = decodeURIComponent(tag);
  const summary = await fetchTagSummary(decodedTag);
  const description = summary.totalCount
    ? `Explore ${summary.totalCount} Agent Skills tagged with ${decodedTag}.`
    : "Discover production-ready AI skills shared by the community.";

  return {
    ...pageMetadata({
      title: decodedTag,
      description,
      path: `/tags/${encodeURIComponent(decodedTag)}`,
    }),
    robots: NOINDEX,
  };
}

export default async function TagPage({ params, searchParams }: TagPageProps) {
  const { tag } = await params;
  const decodedTag = decodeURIComponent(tag);
  const resolvedSearchParams = await searchParams;
  const pageParam =
    typeof resolvedSearchParams?.page === "string"
      ? resolvedSearchParams.page
      : "";
  const parsedPage = Number.parseInt(pageParam, 10);
  const page = Number.isFinite(parsedPage) && parsedPage > 0 ? parsedPage : 1;

  const summary = await fetchTagSummary(decodedTag);

  if (!summary.totalCount) {
    notFound();
  }

  const totalPages = Math.max(
    1,
    Math.ceil(summary.totalCount / DEFAULT_PAGE_SIZE)
  );
  const currentPage = Math.min(page, totalPages);
  const skillsPage = await fetchTagSkillsPage({
    tag: decodedTag,
    page: currentPage,
    pageSize: DEFAULT_PAGE_SIZE,
  });
  const buildPageHref = (value: number) =>
    value > 1
      ? `/tags/${encodeURIComponent(decodedTag)}?page=${value}`
      : `/tags/${encodeURIComponent(decodedTag)}`;

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <SiteHeader />

      <main className="mx-auto container flex-1 px-4 py-8 sm:px-6 sm:py-10">
        <Breadcrumbs
          items={[
            { name: "tags", path: "/tags" },
            { name: decodedTag, path: buildPageHref(1) },
          ]}
        />
        <PageTitle>
          Agent Skills with tag:{" "}
          <span className="text-brand">{decodedTag}</span>
        </PageTitle>
        <p className="mt-4 text-base leading-7 text-foreground/80">
          {summary.totalCount.toLocaleString("en-US")}{" "}
          {summary.totalCount === 1 ? "skill" : "skills"} with this tag. For
          skills compared side by side, see the{" "}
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
