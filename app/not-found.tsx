import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { Search } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Page not found",
};

const LINK =
  "font-semibold text-ink-foreground underline decoration-brand-bright/60 underline-offset-4 transition-colors hover:text-brand-bright";

export default function NotFound() {
  return (
    <div className="min-h-screen bg-background flex flex-col">
      <SiteHeader />

      <main className="flex flex-1 items-center bg-ink text-ink-foreground">
        <div className="mx-auto container px-4 py-20 sm:px-6">
          <h1 className="max-w-3xl font-display text-[2.75rem] leading-[0.98] font-semibold tracking-[-0.035em] text-balance sm:text-6xl">
            This page is not in the directory.
          </h1>
          <p className="mt-5 max-w-xl text-base leading-7 text-ink-foreground/85 sm:text-lg">
            The skill may have been renamed or removed from its repository.
            Search for it, or browse what is listed now.
          </p>
          <form
            action="/"
            className="mt-8 flex h-14 max-w-2xl items-center rounded-xl bg-white pr-2 pl-4 text-ink focus-within:ring-[3px] focus-within:ring-brand-bright/60"
            role="search"
          >
            <Search aria-hidden="true" className="size-5 shrink-0 text-brand" />
            <input
              aria-label="Search skills"
              className="h-full min-w-0 flex-1 bg-transparent px-3 text-base outline-none placeholder:text-muted-foreground"
              name="q"
              placeholder="Search skills..."
              type="search"
            />
            <button
              className="h-10 shrink-0 cursor-pointer rounded-lg bg-brand-bright px-4 text-sm font-semibold text-ink transition-opacity hover:opacity-85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
              type="submit"
            >
              Search
            </button>
          </form>
          <p className="mt-5 flex flex-wrap gap-x-6 gap-y-2 text-sm">
            <Link className={LINK} href="/skills">
              Browse top skills
            </Link>
            <Link className={LINK} href="/repos">
              Browse repositories
            </Link>
          </p>
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
