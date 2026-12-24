// The most carried version first; versions past the last color share it.
const VERSION_COLORS = [
  { fill: "fill-primary", background: "bg-primary" },
  { fill: "fill-amber-500", background: "bg-amber-500" },
  { fill: "fill-ink", background: "bg-ink" },
  { fill: "fill-rose-400", background: "bg-rose-400" },
  { fill: "fill-sky-500", background: "bg-sky-500" },
  { fill: "fill-lime-600", background: "bg-lime-600" },
  { fill: "fill-violet-400", background: "bg-violet-400" },
  { fill: "fill-stone-500", background: "bg-stone-500" },
];

export function versionColor(index: number) {
  return VERSION_COLORS[Math.min(index, VERSION_COLORS.length - 1)];
}

const COLUMNS = 25;
const CELL = 15;
const SIZE = 12;

function squarePath(from: number, to: number) {
  let path = "";
  for (let index = from; index < to; index += 1) {
    const x = (index % COLUMNS) * CELL;
    const y = Math.floor(index / COLUMNS) * CELL;
    path += `M${x} ${y}h${SIZE}v${SIZE}h-${SIZE}z`;
  }
  return path;
}

// One square per repository that carries a name, grouped by the version it
// holds. Repositories of versions the page does not list stay grey.
export function RepositorySquares({
  counts,
  total,
  className,
}: {
  // Repositories per version, in the order of the versions table.
  counts: number[];
  total: number;
  className?: string;
}) {
  const ends = counts.reduce<number[]>(
    (sums, count) => [...sums, Math.min(total, (sums.at(-1) ?? 0) + count)],
    []
  );
  const width = COLUMNS * CELL - (CELL - SIZE);
  const height = Math.ceil(total / COLUMNS) * CELL - (CELL - SIZE);

  return (
    <svg
      aria-hidden="true"
      className={className}
      height={height}
      style={{ maxWidth: "100%", height: "auto" }}
      viewBox={`0 0 ${width} ${height}`}
      width={width}
    >
      {ends.map((end, index) => (
        <path
          key={index}
          className={versionColor(index).fill}
          d={squarePath(ends[index - 1] ?? 0, end)}
        />
      ))}
      <path
        className="fill-foreground/15"
        d={squarePath(ends.at(-1) ?? 0, total)}
      />
    </svg>
  );
}
