import { currentRepoId } from "./skill-seo";

export const BADGE_LABEL = "agent-skills.md";

// The README badge of a repository, served by app/badge/[owner]/[repo].
export function badgePath(repoId: string) {
  return `/badge/${repoId.split("/").map(encodeURIComponent).join("/")}`;
}

export function skillCountLabel(count: number) {
  return `${count.toLocaleString("en-US")} ${count === 1 ? "skill" : "skills"}`;
}

// Advance widths of Verdana at 11px, the font the badge names first.
const CHAR_WIDTHS: Record<string, number> = {
  " ": 3.87,
  ",": 4,
  "-": 4.99,
  ".": 4,
  "/": 4.99,
  _: 6.99,
  a: 6.61,
  b: 6.85,
  c: 5.73,
  d: 6.85,
  e: 6.55,
  f: 3.87,
  g: 6.85,
  h: 6.96,
  i: 3.02,
  j: 3.79,
  k: 6.51,
  l: 3.02,
  m: 10.7,
  n: 6.96,
  o: 6.68,
  p: 6.85,
  q: 6.85,
  r: 4.69,
  s: 5.73,
  t: 4.33,
  u: 6.96,
  v: 6.51,
  w: 9,
  x: 6.51,
  y: 6.51,
  z: 5.78,
};
const DIGIT_WIDTH = 6.99;
// Capitals and anything unlisted: wide enough for all but M and W.
const OTHER_WIDTH = 8.3;

export function estimateTextWidth(text: string) {
  return Array.from(text).reduce(
    (width, char) =>
      width +
      (CHAR_WIDTHS[char] ?? (/\d/.test(char) ? DIGIT_WIDTH : OTHER_WIDTH)),
    0
  );
}

export function escapeXml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

const HEIGHT = 20;
const PADDING = 6;
const LABEL_COLOR = "#555";
const MESSAGE_COLOR = "#0f766e";

type BadgeInput = {
  label: string;
  message: string;
  // What a screen reader and a hover say; the two texts when left out.
  title?: string;
};

// A flat badge in the layout shields.io made familiar: a grey label and a
// coloured message. textLength makes a viewer without Verdana fit its own
// font to the estimated width, so the text is never cut off.
export function buildBadgeSvg({ label, message, title }: BadgeInput) {
  const labelText = Math.ceil(estimateTextWidth(label));
  const messageText = Math.ceil(estimateTextWidth(message));
  const labelWidth = labelText + PADDING * 2;
  const messageWidth = messageText + PADDING * 2;
  const width = labelWidth + messageWidth;
  const name = escapeXml(title ?? `${label}: ${message}`);

  // Drawn at ten times the size and scaled down, which keeps small text sharp.
  const text = (value: string, center: number, length: number) =>
    `<text aria-hidden="true" x="${center * 10}" y="150" fill="#010101" fill-opacity=".3" transform="scale(.1)" textLength="${length * 10}">${escapeXml(value)}</text>` +
    `<text x="${center * 10}" y="140" transform="scale(.1)" textLength="${length * 10}">${escapeXml(value)}</text>`;

  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${HEIGHT}" viewBox="0 0 ${width} ${HEIGHT}" role="img" aria-label="${name}">` +
    `<title>${name}</title>` +
    `<linearGradient id="s" x2="0" y2="100%"><stop offset="0" stop-color="#bbb" stop-opacity=".1"/><stop offset="1" stop-opacity=".1"/></linearGradient>` +
    `<clipPath id="r"><rect width="${width}" height="${HEIGHT}" rx="3" fill="#fff"/></clipPath>` +
    `<g clip-path="url(#r)">` +
    `<rect width="${labelWidth}" height="${HEIGHT}" fill="${LABEL_COLOR}"/>` +
    `<rect x="${labelWidth}" width="${messageWidth}" height="${HEIGHT}" fill="${MESSAGE_COLOR}"/>` +
    `<rect width="${width}" height="${HEIGHT}" fill="url(#s)"/>` +
    `</g>` +
    `<g fill="#fff" text-anchor="middle" font-family="Verdana,Geneva,DejaVu Sans,sans-serif" text-rendering="geometricPrecision" font-size="110">` +
    text(label, labelWidth / 2, labelText) +
    text(message, labelWidth + messageWidth / 2, messageText) +
    `</g></svg>`
  );
}

type RepoRow = { id: string; url: string; skillCount: number };

// The stored repository a badge address names. `rows` are the ids of one
// GitHub repository that hold skills: it is stored under every name it had
// and sometimes in two letter cases. The id as written wins; failing that,
// the id holding the most skills and, on a tie, the one GitHub uses today,
// which is the one the repository list keeps.
export function pickBadgeRepo<Row extends RepoRow>(
  requestedId: string,
  rows: Row[]
): Row | null {
  const listed = rows.filter((row) => row.skillCount > 0);
  const exact = listed.find((row) => row.id === requestedId);
  if (exact) {
    return exact;
  }
  const [best] = [...listed].sort(
    (left, right) =>
      right.skillCount - left.skillCount ||
      Number(right.id === currentRepoId(right.url)) -
        Number(left.id === currentRepoId(left.url)) ||
      (left.id < right.id ? -1 : 1)
  );
  return best ?? null;
}
