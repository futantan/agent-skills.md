"use client";
import { IntentLink } from "@/components/intent-link";

// A client component so that the rows arrive as plain data. Rendered on the
// server, a hundred rows reach the browser as separately streamed elements,
// and React fails to hydrate the page when it gets to the table before the
// last of them.

export type LeaderboardRow = {
  slug: string;
  name: string;
  href: string;
  avatarUrl: string;
  // null for an author without stars.
  starRank: number | null;
  stars: number;
  skillCount: number;
  repositoryCount: number;
};

const number = (value: number) => value.toLocaleString("en-US");

// Below md each row is a card and the cells carry their own labels.
const CELL = "block md:table-cell md:px-4 md:py-3 md:align-middle";
const STAT_CELL = `${CELL} max-md:mt-2 max-md:mr-4 max-md:inline-block max-md:text-xs md:text-right md:whitespace-nowrap md:tabular-nums`;
const HEAD_CELL =
  "px-4 py-3 text-left text-xs font-semibold text-muted-foreground";
const MOBILE_LABEL = "text-muted-foreground md:hidden";

export function AuthorLeaderboardTable({ rows }: { rows: LeaderboardRow[] }) {
  return (
    <table className="mt-6 block w-full text-sm md:table md:overflow-hidden md:rounded-2xl md:border md:border-border/40 md:bg-card/50">
      <thead className="hidden border-b border-border/40 bg-muted/30 md:table-header-group">
        <tr>
          <th className={`${HEAD_CELL} w-20`} scope="col">
            Rank
          </th>
          <th className={HEAD_CELL} scope="col">
            Author
          </th>
          <th className={`${HEAD_CELL} text-right`} scope="col">
            Stars
          </th>
          <th className={`${HEAD_CELL} text-right`} scope="col">
            Skills
          </th>
          <th className={`${HEAD_CELL} text-right`} scope="col">
            Repositories
          </th>
        </tr>
      </thead>
      <tbody className="block space-y-3 md:table-row-group md:space-y-0 md:divide-y md:divide-border/40">
        {rows.map((author) => (
          <tr
            key={author.slug}
            className="relative block rounded-2xl border border-border/40 bg-card/50 py-3.5 pr-4 pl-[4.25rem] transition-colors md:table-row md:rounded-none md:border-0 md:bg-transparent md:p-0 md:hover:bg-muted/40"
          >
            <td
              className={`${CELL} font-mono text-sm text-muted-foreground max-md:float-right max-md:text-xs md:text-base md:font-medium md:text-foreground`}
            >
              {author.starRank ? (
                <>
                  <span className="text-primary">#</span>
                  {number(author.starRank)}
                </>
              ) : (
                <span aria-label="No stars to rank">-</span>
              )}
            </td>
            <th className={`${CELL} text-left font-normal`} scope="row">
              <IntentLink
                className="group flex min-w-0 items-center gap-3 font-semibold text-foreground transition-colors hover:text-primary"
                href={author.href}
              >
                <img
                  alt=""
                  className="size-10 shrink-0 rounded-xl border border-border/70 bg-muted object-cover max-md:absolute max-md:top-3.5 max-md:left-4 md:size-9"
                  height={40}
                  loading="lazy"
                  src={author.avatarUrl}
                  width={40}
                />
                <span className="min-w-0 truncate">{author.name}</span>
              </IntentLink>
            </th>
            <td className={STAT_CELL}>
              <span aria-hidden="true" className={MOBILE_LABEL}>
                ★{" "}
              </span>
              {number(author.stars)}
            </td>
            <td className={STAT_CELL}>
              {number(author.skillCount)}
              <span className={MOBILE_LABEL}>
                {author.skillCount === 1 ? " skill" : " skills"}
              </span>
            </td>
            <td className={STAT_CELL}>
              {number(author.repositoryCount)}
              <span className={MOBILE_LABEL}>
                {author.repositoryCount === 1 ? " repo" : " repos"}
              </span>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
