import { IntentLink } from "@/components/intent-link";

type Term = { name: string; count: number };

// Every tag or category on one page, each with how many skills carry it.
export function TermList({
  terms,
  buildHref,
}: {
  terms: Term[];
  buildHref: (name: string) => string;
}) {
  return (
    <ul className="mt-10 grid grid-cols-1 gap-x-10 border-b border-line sm:grid-cols-2 lg:grid-cols-3">
      {terms.map(({ name, count }) => (
        <li key={name} className="min-w-0 border-t border-line">
          <IntentLink
            className="group flex items-baseline justify-between gap-4 py-3.5 focus-visible:outline-2 focus-visible:outline-brand"
            href={buildHref(name)}
          >
            <h2 className="min-w-0 truncate font-display text-lg leading-6 font-semibold tracking-tight text-foreground transition-colors group-hover:text-brand">
              {name}
            </h2>
            <span className="shrink-0 text-[13px] text-muted-foreground tabular-nums">
              {count.toLocaleString("en-US")} {count === 1 ? "skill" : "skills"}
            </span>
          </IntentLink>
        </li>
      ))}
    </ul>
  );
}
