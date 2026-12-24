import { IntentLink } from "@/components/intent-link";
import { cardSerif } from "@/app/authors/serif";
import { AuthorLeaderboardTable } from "@/components/author-leaderboard-table";
import { PaginationNav } from "@/components/pagination-nav";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { authorPath, avatarAtSize } from "@/lib/author-showcase";
import { AUTHORS_PAGE_SIZE, fetchAuthorsPage } from "@/lib/browse-queries";
import { hubMetadata, NOINDEX } from "@/lib/page-metadata";
import { parseHubPage } from "@/lib/skill-seo";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";

const DESCRIPTION =
  "Browse every GitHub author we have indexed, and explore their published Agent Skills.";

const authorsPath = (page: number) =>
  page > 1 ? `/authors?page=${page}` : "/authors";

// The first authors of the first page get a plate each.
const PODIUM = 3;

const number = (value: number) => value.toLocaleString("en-US");

const avatar = (url: string, size: number) => avatarAtSize(url, size) ?? url;

type AuthorsPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export async function generateMetadata({
  searchParams,
}: AuthorsPageProps): Promise<Metadata> {
  const page = parseHubPage((await searchParams).page);
  const metadata = hubMetadata({
    title: "Agent Skills Authors",
    description: DESCRIPTION,
    page,
    buildPath: authorsPath,
  });
  if (!page) {
    return metadata;
  }

  // Authors with indexable skills come first. A page past them leads only to
  // noindex pages, so it is noindex itself, without a canonical.
  const { authors } = await fetchAuthorsPage(page);
  return authors.some((author) => author.indexableCount > 0)
    ? metadata
    : { ...metadata, alternates: undefined, robots: NOINDEX };
}

export default async function AuthorsPage({ searchParams }: AuthorsPageProps) {
  const page = parseHubPage((await searchParams).page);
  if (!page) {
    notFound();
  }

  const { authors, total } = await fetchAuthorsPage(page);
  if (page > 1 && authors.length === 0) {
    notFound();
  }

  const podium = page === 1 ? authors.slice(0, PODIUM) : [];
  const rows = authors.slice(podium.length);

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <SiteHeader />

      <main className="relative mx-auto container flex-1 px-4 pt-10 pb-16 sm:px-6 sm:pt-14">
        <div className="pointer-events-none absolute inset-0 -z-10">
          <div className="absolute inset-x-0 top-0 h-64 bg-[radial-gradient(circle_at_top,rgba(56,189,248,0.15),transparent_65%)]" />
        </div>

        <div className="max-w-3xl">
          <p className="text-sm font-semibold text-muted-foreground">
            Agent Skills Authors
          </p>
          <h1 className="mt-4 text-4xl font-bold tracking-tighter text-balance text-foreground sm:text-6xl">
            {number(total)} authors, ranked by GitHub stars
          </h1>
          <p className="mt-5 text-sm leading-6 text-muted-foreground sm:text-base sm:leading-7">
            Every GitHub account with an agent skill in the directory. The rank
            adds up the stars of the repositories an author owns. Authors with a
            skill that can be read here in full are listed first, so a rank can
            be skipped on this page and appear on a later one. Each name opens a
            page the author can share.
          </p>
        </div>

        {authors.length === 0 ? (
          <div className="mt-16 rounded-2xl border border-border/50 bg-muted/30 p-8 text-center text-sm text-muted-foreground">
            No GitHub authors have been indexed yet.
          </div>
        ) : null}

        {podium.length > 0 ? (
          <ol className="mt-10 grid gap-4 md:grid-cols-3">
            {podium.map((author) => (
              <li key={author.slug}>
                <IntentLink
                  className="group flex h-full flex-col border-t-4 border-[#17201e] bg-[#f4eee1] p-6 text-[#17201e] transition duration-200 hover:-translate-y-0.5 hover:shadow-lg hover:shadow-[#17201e]/10 sm:p-7"
                  href={authorPath(author.slug)}
                >
                  <span className="flex items-start justify-between gap-4">
                    <img
                      alt=""
                      className="size-16 rounded-full border-2 border-[#17201e] bg-white object-cover"
                      height={64}
                      src={avatar(author.avatarUrl, 128)}
                      width={64}
                    />
                    {author.starRank ? (
                      <span
                        className={`${cardSerif.className} flex items-baseline leading-none text-[#0f5c55]`}
                      >
                        <span className="mr-1.5 text-2xl italic">No.</span>
                        <span className="text-7xl tracking-tight">
                          {number(author.starRank)}
                        </span>
                      </span>
                    ) : null}
                  </span>
                  <span
                    className={`${cardSerif.className} mt-5 block text-5xl leading-none tracking-tight wrap-anywhere decoration-[#0f5c55] decoration-2 underline-offset-8 group-hover:underline`}
                  >
                    {author.name}
                  </span>
                  <span className="mt-auto grid grid-cols-2 gap-4 pt-7">
                    <span className="border-t border-[#cfc6b3] pt-3">
                      <span className="block text-sm text-[#6a6f69]">
                        GitHub stars
                      </span>
                      <span
                        className={`${cardSerif.className} mt-0.5 block text-4xl leading-none`}
                      >
                        {number(author.stars)}
                      </span>
                    </span>
                    <span className="border-t border-[#cfc6b3] pt-3">
                      <span className="block text-sm text-[#6a6f69]">
                        Skills
                      </span>
                      <span
                        className={`${cardSerif.className} mt-0.5 block text-4xl leading-none`}
                      >
                        {number(author.skillCount)}
                      </span>
                    </span>
                  </span>
                </IntentLink>
              </li>
            ))}
          </ol>
        ) : null}

        {rows.length > 0 ? (
          // The boundary lets React wait for the rows instead of hydrating a
          // table whose data has not all arrived.
          <Suspense>
            <AuthorLeaderboardTable
              rows={rows.map((author) => ({
                slug: author.slug,
                name: author.name,
                href: authorPath(author.slug),
                avatarUrl: avatar(author.avatarUrl, 80),
                starRank: author.starRank,
                stars: author.stars,
                skillCount: author.skillCount,
                repositoryCount: author.repositoryCount,
              }))}
            />
          </Suspense>
        ) : null}

        <PaginationNav
          buildHref={authorsPath}
          currentPage={page}
          totalItems={total}
          totalPages={Math.ceil(total / AUTHORS_PAGE_SIZE)}
        />
      </main>

      <SiteFooter />
    </div>
  );
}
