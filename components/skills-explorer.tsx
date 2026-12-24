"use client";

import { CarbonAdSlot } from "@/components/carbon-ad";
import { PaginationNav } from "@/components/pagination-nav";
import { SkillCard } from "@/components/skill-card";
import { SkillRow } from "@/components/skill-row";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "@/components/ui/input-group";
import { orpc } from "@/lib/api/orpc";
import { DEFAULT_PAGE_SIZE } from "@/lib/skills-pagination";
import type { SkillsPage } from "@/lib/types";
import { useQuery } from "@tanstack/react-query";
import { cn } from "@/lib/utils";
import { Loader2, Search, X } from "lucide-react";
import Link from "next/link";
import { debounce, parseAsInteger, parseAsString, useQueryState } from "nuqs";
import {
  useCallback,
  useEffect,
  useRef,
  useSyncExternalStore,
  type FormEvent,
  type ReactNode,
} from "react";

type SkillsExplorerProps = {
  initialPage: SkillsPage;
  initialQuery: string;
  // The first screen's text, above the search box, and the art beside it.
  hero: ReactNode;
  art: ReactNode;
  // Both shown on the first page of the full listing, not with search results:
  // the rail under the ad, and what follows the ranked list.
  rail: ReactNode;
  children?: ReactNode;
};

// The first results are a ranked list, the others are cards. On a phone the ad
// follows the top of the list, so it is reached within two screens.
const ROWS_BEFORE_AD = 3;
const ROWS = 11;

const SEARCH_PRESETS: Array<{ label: string; query: string }> = [
  { label: "UI", query: "ui" },
  { label: "React", query: "react" },
  { label: "TypeScript", query: "typescript" },
  { label: "Frontend", query: "frontend" },
  { label: "Tailwind", query: "tailwind" },
  { label: "Next.js", query: "nextjs" },
];

// For readers whose browser is in Chinese: many skills are described in
// Chinese, and nothing else on the page says that they can be searched so.
const CHINESE_SEARCH_PRESETS = [
  "公众号",
  "小红书",
  "写作",
  "论文",
  "数据分析",
  "飞书",
].map((query) => ({ label: query, query }));

const neverChanges = () => () => {};

// The results follow the box as it changes. The forms are for the time before
// the scripts have loaded, when only the browser can answer.
const keepPage = (event: FormEvent) => event.preventDefault();

// False on the server, so the HTML is the same for every reader and crawler.
function useReadsChinese() {
  return useSyncExternalStore(
    neverChanges,
    () => /^zh\b/i.test(navigator.language),
    () => false
  );
}

export function SkillsExplorer({
  initialPage,
  initialQuery,
  hero,
  art,
  rail,
  children,
}: SkillsExplorerProps) {
  const [urlQuery, setUrlQuery] = useQueryState("q", {
    ...parseAsString.withDefault(""),
    history: "replace",
    limitUrlUpdates: debounce(300),
  });
  const [page, setPage] = useQueryState("page", {
    ...parseAsInteger.withDefault(1),
    history: "replace",
  });

  const readsChinese = useReadsChinese();
  const presets = readsChinese ? CHINESE_SEARCH_PRESETS : SEARCH_PRESETS;

  const activeQuery = urlQuery.trim();
  const pageSize = DEFAULT_PAGE_SIZE;
  const isInitialState =
    page === initialPage.page && activeQuery === initialQuery;

  const searchQuery = useQuery<SkillsPage>(
    orpc.skills.search.queryOptions({
      input: { query: activeQuery || undefined, page, pageSize },
      initialData: isInitialState ? initialPage : undefined,
      placeholderData: (previous) => previous,
      staleTime: 30_000,
    })
  );

  const pageData = searchQuery.data ?? initialPage;
  const skills = pageData.items;
  const totalPages = pageData.totalPages;
  const currentPage = page;

  const handleSearchChange = useCallback(
    (value: string) => {
      void setUrlQuery(value);
      if (page !== 1) {
        void setPage(1);
      }
    },
    [page, setPage, setUrlQuery]
  );

  // What a reader typed before the scripts had loaded is in the box and
  // nowhere else.
  const searchBox = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const typed = searchBox.current?.value;
    if (typed !== undefined && typed !== urlQuery) {
      handleSearchChange(typed);
    }
  }, [handleSearchChange, urlQuery]);

  useEffect(() => {
    if (!searchQuery.isPlaceholderData && totalPages > 0 && page > totalPages) {
      void setPage(totalPages);
    }
  }, [page, searchQuery.isPlaceholderData, setPage, totalPages]);

  const foundNothing = pageData.total === 0 && !searchQuery.isPlaceholderData;
  const isFrontPage = !activeQuery && currentPage === 1;
  const firstRank = (currentPage - 1) * pageSize + 1;
  const rankedRows = (from: number, to: number) =>
    skills.slice(from, to).map((skill, index) => (
      <li key={skill.id}>
        <SkillRow rank={firstRank + from + index} skill={skill} />
      </li>
    ));

  return (
    <>
      <div className="relative overflow-hidden bg-ink text-ink-foreground">
        <div className="mx-auto container grid gap-12 px-4 pt-10 pb-10 sm:px-6 sm:pt-14 lg:h-105 lg:grid-cols-[minmax(0,1fr)_23.5rem] lg:pb-0 xl:grid-cols-[minmax(0,1fr)_30rem]">
          <div className="min-w-0">
            {hero}
            <form action="/" onSubmit={keepPage} role="search">
              <InputGroup className="mt-7 h-14 w-full max-w-2xl rounded-xl border-transparent bg-white text-foreground has-[[data-slot=input-group-control]:focus-visible]:border-brand-bright has-[[data-slot=input-group-control]:focus-visible]:ring-brand-bright/60">
                <InputGroupAddon className="pl-4">
                  <Search className="size-5 text-brand" />
                </InputGroupAddon>
                <InputGroupInput
                  aria-label="Search skills"
                  className="h-full text-base md:text-base"
                  name="q"
                  onChange={(event) => handleSearchChange(event.target.value)}
                  placeholder={
                    readsChinese ? "搜索技能，中文也可以" : "Search skills..."
                  }
                  ref={searchBox}
                  value={urlQuery}
                />
                {(searchQuery.isFetching || urlQuery.trim()) && (
                  <InputGroupAddon align="inline-end" className="pr-3">
                    {searchQuery.isFetching ? (
                      <Loader2 className="size-5 animate-spin" />
                    ) : (
                      <InputGroupButton
                        aria-label="Clear search"
                        onClick={() => handleSearchChange("")}
                        size="icon-sm"
                        variant="ghost"
                      >
                        <X className="h-4 w-4" />
                      </InputGroupButton>
                    )}
                  </InputGroupAddon>
                )}
              </InputGroup>
            </form>
            <div
              className="mt-4 flex flex-wrap items-center gap-x-1 gap-y-1 text-sm"
              lang={readsChinese ? "zh" : undefined}
            >
              <p className="mr-2 text-ink-muted max-sm:w-full">
                {readsChinese ? "试试搜" : "Popular searches"}
              </p>
              <form
                action="/"
                className="flex flex-wrap gap-1 max-sm:-ml-2"
                onSubmit={keepPage}
              >
                {presets.map((preset) => (
                  <PresetButton
                    key={preset.query}
                    isActive={activeQuery.toLowerCase() === preset.query}
                    onClick={() => handleSearchChange(preset.query)}
                    query={preset.query}
                  >
                    {preset.label}
                  </PresetButton>
                ))}
                {activeQuery && (
                  <PresetButton onClick={() => handleSearchChange("")} query="">
                    {readsChinese ? "清除" : "Reset"}
                  </PresetButton>
                )}
              </form>
            </div>
          </div>
          <div className="relative hidden lg:block">{art}</div>
        </div>
      </div>

      <main className="mx-auto container px-4 pt-8 pb-16 sm:px-6">
        {/* One column below lg: both wrappers dissolve so the ad can sit inside
            the list instead of after it. */}
        <div className="flex flex-col lg:grid lg:grid-cols-[minmax(0,1fr)_23.5rem] lg:gap-10">
          <div className="contents lg:block lg:min-w-0">
            <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 max-lg:order-1">
              <h2 className="font-display text-2xl font-semibold tracking-tight wrap-anywhere text-foreground">
                {activeQuery
                  ? `Skills matching “${activeQuery}”`
                  : "Popular skills"}
              </h2>
              <p className="text-sm tabular-nums text-muted-foreground">
                {pageData.total.toLocaleString("en-US")} skills
              </p>
            </div>
            {foundNothing ? (
              <NothingFound
                didYouMean={pageData.didYouMean}
                onSearch={handleSearchChange}
              />
            ) : null}
            <ol className="max-lg:order-1">{rankedRows(0, ROWS_BEFORE_AD)}</ol>
            <ol
              className="border-b border-line max-lg:order-3"
              start={firstRank + ROWS_BEFORE_AD}
            >
              {rankedRows(ROWS_BEFORE_AD, ROWS)}
            </ol>
          </div>
          <aside className="contents lg:block">
            <CarbonAdSlot className="max-lg:order-2 max-lg:mb-4 max-sm:-mx-4 max-sm:w-auto" />
            {isFrontPage ? (
              <div className="max-lg:order-4 max-lg:mt-12 lg:mt-6">{rail}</div>
            ) : null}
          </aside>
        </div>

        {isFrontPage ? children : null}

        {skills.length > ROWS ? (
          <>
            {isFrontPage ? (
              <h2 className="mt-16 font-display text-2xl font-semibold tracking-tight text-foreground">
                More popular skills
              </h2>
            ) : null}
            <ul
              className={cn(
                "grid auto-rows-[13rem] gap-4 sm:grid-cols-2 lg:grid-cols-3",
                isFrontPage ? "mt-6" : "mt-10"
              )}
            >
              {skills.slice(ROWS).map((skill) => (
                <li key={skill.id} className="min-w-0">
                  <SkillCard skill={skill} />
                </li>
              ))}
            </ul>
          </>
        ) : null}
        <PaginationNav
          buildHref={(value) =>
            value > 1
              ? `/?page=${value}${activeQuery ? `&q=${encodeURIComponent(activeQuery)}` : ""}`
              : activeQuery
                ? `/?q=${encodeURIComponent(activeQuery)}`
                : "/"
          }
          currentPage={currentPage}
          totalItems={pageData.total}
          totalPages={totalPages}
        />
      </main>
    </>
  );
}

const TEXT_LINK =
  "font-semibold text-foreground underline decoration-brand/50 underline-offset-4 transition-colors hover:text-brand";

// In place of the list, above the ad, when no skill matches the search.
function NothingFound({
  didYouMean,
  onSearch,
}: {
  didYouMean?: string;
  onSearch: (query: string) => void;
}) {
  return (
    <div className="border-t border-line pt-5 pb-8 text-base leading-7 text-foreground/80 max-lg:order-1 [&>p]:max-w-[60ch]">
      {didYouMean ? (
        <p className="mb-3 text-lg">
          Did you mean{" "}
          <button
            className={cn(TEXT_LINK, "cursor-pointer")}
            onClick={() => onSearch(didYouMean)}
            type="button"
          >
            {didYouMean}
          </button>
          ?
        </p>
      ) : null}
      <p>
        A skill has to hold every word of the search in its name, description or
        tags. Fewer or shorter words find more.
      </p>
      <p className="mt-3">
        Looking for a GitHub repository that is not listed yet?{" "}
        <Link className={TEXT_LINK} href="/submit">
          Add its skills
        </Link>
        .
      </p>
    </div>
  );
}

function PresetButton({
  isActive = false,
  query,
  onClick,
  children,
}: {
  isActive?: boolean;
  query: string;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      aria-pressed={isActive}
      className={cn(
        "cursor-pointer rounded-md px-2 py-1 font-medium transition-colors focus-visible:outline-2 focus-visible:outline-brand-bright",
        isActive
          ? "bg-brand-bright text-ink"
          : "text-ink-foreground underline decoration-ink-muted/50 underline-offset-4 hover:bg-white/10"
      )}
      name="q"
      onClick={onClick}
      type="submit"
      value={query}
    >
      {children}
    </button>
  );
}
