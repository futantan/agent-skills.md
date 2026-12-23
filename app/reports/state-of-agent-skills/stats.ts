// The arithmetic of the report, apart from the database so it can be tested.

export type RepositoryRow = {
  id: string;
  url: string;
  skillCount: number;
  stars: number;
  license: string | null;
};

export type Bucket = { label: string; repositories: number; skills: number };

// A share to one decimal. A share that is not zero or everything never reads
// as 0.0% or 100.0%.
export function percent(part: number, total: number) {
  if (total <= 0) {
    return "0%";
  }
  const share = (part / total) * 100;
  if (part > 0 && share < 0.05) {
    return "under 0.1%";
  }
  if (part < total && share >= 99.95) {
    return "over 99.9%";
  }
  return `${share.toFixed(1)}%`;
}

// Nearest rank, as percentile_disc in Postgres: the smallest value with at
// least `fraction` of the values at or below it. `ascending` must be sorted.
export function percentile(ascending: number[], fraction: number) {
  if (ascending.length === 0) {
    return 0;
  }
  const rank = Math.max(1, Math.ceil(fraction * ascending.length));
  return ascending[rank - 1];
}

type Range = { label: string; from: number; to: number };

const SIZE_RANGES: Range[] = [
  { label: "1 skill", from: 1, to: 1 },
  { label: "2 to 5", from: 2, to: 5 },
  { label: "6 to 20", from: 6, to: 20 },
  { label: "21 to 100", from: 21, to: 100 },
  { label: "101 to 500", from: 101, to: 500 },
  { label: "Over 500", from: 501, to: Infinity },
];

const STAR_RANGES: Range[] = [
  { label: "No stars", from: 0, to: 0 },
  { label: "1 to 9", from: 1, to: 9 },
  { label: "10 to 99", from: 10, to: 99 },
  { label: "100 to 999", from: 100, to: 999 },
  { label: "1,000 to 9,999", from: 1000, to: 9999 },
  { label: "10,000 or more", from: 10000, to: Infinity },
];

function bucketsOf(
  rows: RepositoryRow[],
  ranges: Range[],
  valueOf: (row: RepositoryRow) => number
): Bucket[] {
  return ranges.map(({ label, from, to }) => {
    const inRange = rows.filter(
      (row) => valueOf(row) >= from && valueOf(row) <= to
    );
    return {
      label,
      repositories: inRange.length,
      skills: sumSkills(inRange),
    };
  });
}

function sumSkills(rows: RepositoryRow[]) {
  return rows.reduce((sum, row) => sum + row.skillCount, 0);
}

const byId = (left: RepositoryRow, right: RepositoryRow) =>
  left.id < right.id ? -1 : left.id > right.id ? 1 : 0;

export const LARGEST_SHOWN = 10;
export const MOST_STARRED_SHOWN = 15;
const LICENSES_SHOWN = 6;

export const NO_LICENSE = "No license detected";
export const UNRECOGNIZED_LICENSE = "A license GitHub does not recognize";
export const OTHER_LICENSES = "Other licenses";

// GitHub reports an SPDX id, NOASSERTION for a license file it cannot name,
// and nothing when it finds no license.
function licenseLabel(license: string | null) {
  if (!license) {
    return NO_LICENSE;
  }
  return license === "NOASSERTION" ? UNRECOGNIZED_LICENSE : license;
}

function licensesOf(rows: RepositoryRow[]): Bucket[] {
  const byLabel = new Map<string, RepositoryRow[]>();
  for (const row of rows) {
    const label = licenseLabel(row.license);
    byLabel.set(label, [...(byLabel.get(label) ?? []), row]);
  }
  const all = [...byLabel]
    .map(([label, group]) => ({
      label,
      repositories: group.length,
      skills: sumSkills(group),
    }))
    .sort(
      (left, right) =>
        right.repositories - left.repositories ||
        (left.label < right.label ? -1 : 1)
    );
  const shown = all.slice(0, LICENSES_SHOWN);
  const rest = all.slice(LICENSES_SHOWN);
  if (rest.length === 0) {
    return shown;
  }
  return [
    ...shown,
    {
      label: OTHER_LICENSES,
      repositories: rest.reduce((sum, row) => sum + row.repositories, 0),
      skills: rest.reduce((sum, row) => sum + row.skills, 0),
    },
  ];
}

// Every figure the report derives from the list of repositories, one row per
// GitHub repository.
export function summarizeRepositories(rows: RepositoryRow[]) {
  const sizes = rows.map((row) => row.skillCount).sort((a, b) => a - b);
  const largest = [...rows]
    .sort(
      (left, right) => right.skillCount - left.skillCount || byId(left, right)
    )
    .slice(0, LARGEST_SHOWN);
  const mostStarred = [...rows]
    .sort((left, right) => right.stars - left.stars || byId(left, right))
    .slice(0, MOST_STARRED_SHOWN);

  return {
    repositories: rows.length,
    skills: sumSkills(rows),
    medianSkills: percentile(sizes, 0.5),
    p90Skills: percentile(sizes, 0.9),
    sizeBuckets: bucketsOf(rows, SIZE_RANGES, (row) => row.skillCount),
    largest,
    largestSkills: sumSkills(largest),
    starBuckets: bucketsOf(rows, STAR_RANGES, (row) => row.stars),
    mostStarred,
    licenses: licensesOf(rows),
  };
}

export type RepositorySummary = ReturnType<typeof summarizeRepositories>;

// Each month with the skills first seen in it and the total up to its end.
export function withRunningTotal(months: { month: string; skills: number }[]) {
  return months.reduce<{ month: string; skills: number; total: number }[]>(
    (rows, { month, skills }) => [
      ...rows,
      { month, skills, total: (rows.at(-1)?.total ?? 0) + skills },
    ],
    []
  );
}

const MONTH_NAMES = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

// "2026-03" as "Mar 2026".
export function monthLabel(month: string) {
  const [year, number] = month.split("-");
  return `${MONTH_NAMES[Number(number) - 1] ?? number} ${year}`;
}
