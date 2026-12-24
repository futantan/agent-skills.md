import type { ReactNode } from "react";

export function PageTitle({ children }: { children: ReactNode }) {
  return (
    <h1 className="font-display text-[2.5rem] leading-none font-semibold tracking-[-0.035em] text-balance wrap-anywhere text-foreground sm:text-6xl">
      {children}
    </h1>
  );
}

// owner/repo, which breaks after the slash when it does not fit on a line.
export function RepoId({ id }: { id: string }) {
  const [owner, ...rest] = id.split("/");
  return (
    <>
      {owner}/<wbr />
      {rest.join("/")}
    </>
  );
}

// The top of a page about the directory rather than one skill: what the page
// is on the left, what to know before reading it on the right.
export function PageIntro({
  title,
  meta,
  children,
}: {
  title: ReactNode;
  meta?: ReactNode;
  children: ReactNode;
}) {
  return (
    <header className="grid gap-x-10 gap-y-5 lg:grid-cols-2 lg:items-end">
      <div className="min-w-0">
        <PageTitle>{title}</PageTitle>
        {meta ? (
          <p className="mt-4 text-sm text-muted-foreground sm:text-[15px]">
            {meta}
          </p>
        ) : null}
      </div>
      <div className="max-w-[68ch] text-base leading-7 text-foreground/80">
        {children}
      </div>
    </header>
  );
}

// A section with its heading beside the text, so that a reader can run down
// the headings alone.
export function SplitSection({
  id,
  title,
  children,
}: {
  id: string;
  title: ReactNode;
  children: ReactNode;
}) {
  return (
    <section
      aria-labelledby={`${id}-heading`}
      className="grid scroll-mt-14 gap-x-10 gap-y-4 border-t border-line py-10 lg:grid-cols-[20rem_minmax(0,1fr)] lg:py-12"
      id={id}
    >
      <h2
        className="font-display text-2xl leading-[1.15] font-semibold tracking-tight text-balance text-foreground lg:sticky lg:top-24 lg:self-start"
        id={`${id}-heading`}
      >
        {title}
      </h2>
      <div className="max-w-3xl min-w-0 space-y-4 text-base leading-7 text-foreground/80">
        {children}
      </div>
    </section>
  );
}
