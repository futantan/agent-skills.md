import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { buttonVariants } from "@/components/ui/button";
import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Page not found",
};

export default function NotFound() {
  return (
    <div className="min-h-screen bg-background flex flex-col">
      <SiteHeader />

      <main className="relative flex flex-1 items-center">
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <div className="absolute inset-0 bg-[radial-gradient(60%_60%_at_50%_0%,rgba(56,189,248,0.14),transparent_70%)]" />
        </div>

        <div className="relative mx-auto w-full max-w-2xl px-6 py-20 text-center">
          <p className="font-mono text-xs uppercase tracking-[0.3em] text-muted-foreground">
            404
          </p>
          <h1 className="mt-4 text-4xl font-semibold tracking-tight text-foreground sm:text-5xl">
            This page is not in the directory.
          </h1>
          <p className="mt-4 text-base leading-7 text-muted-foreground">
            The skill may have been renamed or removed from its repository.
            Search for it, or browse what is listed now.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Link className={buttonVariants({ variant: "default" })} href="/">
              Search skills
            </Link>
            <Link
              className={buttonVariants({ variant: "outline" })}
              href="/skills"
            >
              Browse top skills
            </Link>
            <Link
              className={buttonVariants({ variant: "outline" })}
              href="/repos"
            >
              Browse repositories
            </Link>
          </div>
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
