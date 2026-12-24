export const DEFAULT_PAGE_SIZE = 50;

// A list this short links to all its pages from each of them; a longer one to
// the pages around the current one, the first and the last. Otherwise the
// middle of a list is many clicks away, for readers and for crawlers.
const ALL_PAGES_LIMIT = 10;
const WINDOW_PAGES = 5;

export function buildPaginationItems(currentPage: number, totalPages: number) {
  if (totalPages <= 1) {
    return [];
  }

  const size = totalPages <= ALL_PAGES_LIMIT ? totalPages : WINDOW_PAGES;
  const start = Math.max(
    1,
    Math.min(currentPage - Math.floor(size / 2), totalPages - size + 1)
  );
  const candidates = new Set([
    1,
    totalPages,
    ...Array.from({ length: size }, (_, index) => start + index),
  ]);
  const sorted = Array.from(candidates).sort((a, b) => a - b);

  const items: Array<number | "ellipsis"> = [];
  let previous = 0;
  for (const value of sorted) {
    if (previous && value - previous > 1) {
      items.push("ellipsis");
    }
    items.push(value);
    previous = value;
  }
  return items;
}
