import { IntentLink } from "@/components/intent-link";

import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
} from "@/components/ui/pagination";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { buildPaginationItems } from "@/lib/skills-pagination";

type PaginationNavProps = {
  currentPage: number;
  totalPages: number;
  totalItems: number;
  buildHref: (page: number) => string;
};

export function PaginationNav({
  currentPage,
  totalPages,
  totalItems,
  buildHref,
}: PaginationNavProps) {
  if (totalPages <= 1) {
    return null;
  }

  const paginationItems = buildPaginationItems(currentPage, totalPages);

  return (
    <div className="mt-10 flex flex-col items-center gap-4">
      <p className="text-sm text-muted-foreground">
        Page {currentPage} of {totalPages.toLocaleString("en-US")} ·{" "}
        {totalItems.toLocaleString("en-US")} results
      </p>
      <Pagination>
        <PaginationContent className="flex-wrap justify-center">
          <PaginationItem>
            {currentPage > 1 ? (
              <IntentLink
                className={buttonVariants({
                  variant: "ghost",
                  size: "default",
                })}
                href={buildHref(currentPage - 1)}
              >
                Previous
              </IntentLink>
            ) : (
              <span
                className={cn(
                  buttonVariants({ variant: "ghost", size: "default" }),
                  "text-muted-foreground"
                )}
                aria-disabled="true"
              >
                Previous
              </span>
            )}
          </PaginationItem>
          {paginationItems.map((item, index) =>
            item === "ellipsis" ? (
              <PaginationItem key={`ellipsis-${index}`}>
                <PaginationEllipsis />
              </PaginationItem>
            ) : (
              <PaginationItem key={item}>
                <IntentLink
                  aria-current={item === currentPage ? "page" : undefined}
                  className={cn(
                    buttonVariants({ variant: "ghost", size: "icon" }),
                    "w-auto min-w-9 px-2 tabular-nums",
                    item === currentPage &&
                      "bg-ink text-ink-foreground hover:bg-ink hover:text-ink-foreground"
                  )}
                  href={buildHref(item)}
                >
                  {item}
                </IntentLink>
              </PaginationItem>
            )
          )}
          <PaginationItem>
            {currentPage < totalPages ? (
              <IntentLink
                className={buttonVariants({
                  variant: "outline",
                  size: "default",
                })}
                href={buildHref(currentPage + 1)}
              >
                Next
              </IntentLink>
            ) : (
              <span
                className={cn(
                  buttonVariants({ variant: "ghost", size: "default" }),
                  "text-muted-foreground"
                )}
                aria-disabled="true"
              >
                Next
              </span>
            )}
          </PaginationItem>
        </PaginationContent>
      </Pagination>
    </div>
  );
}
