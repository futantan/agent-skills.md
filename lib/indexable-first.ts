type Hub = { name: string; count: number; indexableCount: number };

// Authors, tags and categories with the most indexable skills come first, so
// the first pages of their lists lead to skill pages that are indexed.
export function byIndexableSkills(a: Hub, b: Hub) {
  return (
    b.indexableCount - a.indexableCount ||
    b.count - a.count ||
    a.name.localeCompare(b.name)
  );
}

// A listing that puts its indexable skills first reads them with one query
// and the rest with another. This is the slice of each that a page holds.
export function indexableFirstWindow({
  page,
  pageSize,
  indexableCount,
}: {
  page: number;
  pageSize: number;
  indexableCount: number;
}) {
  const start = (page - 1) * pageSize;
  const fromIndexable = Math.max(0, Math.min(pageSize, indexableCount - start));
  return {
    indexable: { offset: start, limit: fromIndexable },
    rest: {
      offset: Math.max(0, start - indexableCount),
      limit: pageSize - fromIndexable,
    },
  };
}
