import {
  authorCardStats,
  authorPath,
  avatarAtSize,
  CARD_COLORS,
  headlineRank,
} from "@/lib/author-showcase";
import { fetchAuthorPage } from "@/lib/browse-queries";
import { siteConfig } from "@/lib/site-config";
import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import { join } from "node:path";

// The card reads the database, which the production build cannot reach.
export const dynamic = "force-dynamic";

export const alt = "Agent skills author card";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

// Social networks keep their own copy; this is for whatever sits in between.
const CACHE_CONTROL =
  "public, max-age=3600, s-maxage=3600, stale-while-revalidate=86400";

// A card drawn while GitHub did not answer shows initials; it is replaced
// sooner.
const NO_AVATAR_CACHE_CONTROL = "public, max-age=300, s-maxage=300";

const AVATAR_SIZE = 132;
const MARGIN = 64;

const SERIF = "Instrument Serif";
const SANS = "Figtree";

const FONTS = [
  { name: SERIF, file: "InstrumentSerif-Regular.ttf", weight: 400 },
  {
    name: SERIF,
    file: "InstrumentSerif-Italic.ttf",
    weight: 400,
    style: "italic",
  },
  { name: SANS, file: "Figtree-Medium.ttf", weight: 500 },
  { name: SANS, file: "Figtree-Bold.ttf", weight: 700 },
] as const;

// The card is set like a printed index card: a serif for the name and the
// figures, the site's sans for the small print. Without the files it falls
// back to the font next/og ships, which is better than no card.
async function loadFonts() {
  try {
    return await Promise.all(
      FONTS.map(async (font) => ({
        name: font.name,
        weight: font.weight,
        style: "style" in font ? font.style : ("normal" as const),
        data: await readFile(join(process.cwd(), "public", "fonts", font.file)),
      }))
    );
  } catch {
    return undefined;
  }
}

// The avatar as a data URL, or null: the renderer fails on an image it cannot
// load, and only GitHub is ever asked.
async function loadAvatar(avatarUrl: string) {
  const url = avatarAtSize(avatarUrl, AVATAR_SIZE * 2);
  if (!url) {
    return null;
  }
  try {
    const response = await fetch(url, {
      signal: AbortSignal.timeout(3000),
      next: { revalidate: 86400 },
    });
    const type = response.headers.get("content-type")?.split(";")[0];
    if (!response.ok || (type !== "image/png" && type !== "image/jpeg")) {
      return null;
    }
    const bytes = Buffer.from(await response.arrayBuffer());
    return `data:${type};base64,${bytes.toString("base64")}`;
  } catch {
    return null;
  }
}

// The name is the largest thing on the card; a long handle steps down so it
// still fits beside the rank.
function nameSize(name: string, hasRank: boolean) {
  const length = Array.from(name).length;
  // Width left for the name in pixels, and the widest a character of the
  // serif runs as a share of its size (capitals and hyphens included).
  const available = hasRank ? 550 : 880;
  const fitted = Math.floor(available / (length * 0.4));
  return Math.max(40, Math.min(148, fitted));
}

const RULE = `2px solid ${CARD_COLORS.text}`;
const HAIRLINE = `1px solid ${CARD_COLORS.border}`;

export default async function AuthorImage({
  params,
}: {
  params: Promise<{ author: string }>;
}) {
  const author = await fetchAuthorPage(
    decodeURIComponent((await params).author)
  );
  if (!author) {
    return new Response("Not found\n", { status: 404 });
  }

  const [fonts, avatar] = await Promise.all([
    loadFonts(),
    loadAvatar(author.avatarUrl),
  ]);
  const stats = authorCardStats({
    totals: author.totals,
    copiedBy: author.copies.repositoryCount,
  });
  const rank = headlineRank(author.rank);
  const address = `${siteConfig.site.url.replace(/^https:\/\//, "")}${authorPath(author.slug)}`;

  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        padding: `44px ${MARGIN}px 46px`,
        backgroundColor: CARD_COLORS.background,
        color: CARD_COLORS.text,
        fontFamily: SANS,
        fontWeight: 500,
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "baseline",
          borderTop: `6px solid ${CARD_COLORS.text}`,
          borderBottom: HAIRLINE,
          padding: "16px 0 14px",
          fontSize: 22,
        }}
      >
        <div style={{ fontSize: 26, fontWeight: 700, letterSpacing: -0.4 }}>
          {siteConfig.site.name}
        </div>
        <div style={{ color: CARD_COLORS.muted }}>{address}</div>
      </div>

      <div
        style={{
          display: "flex",
          flex: 1,
          alignItems: "center",
          justifyContent: "space-between",
          gap: 40,
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 34,
            flex: 1,
            minWidth: 0,
          }}
        >
          {avatar ? (
            <img
              alt=""
              height={AVATAR_SIZE}
              src={avatar}
              style={{
                borderRadius: AVATAR_SIZE,
                border: RULE,
              }}
              width={AVATAR_SIZE}
            />
          ) : (
            <div
              style={{
                width: AVATAR_SIZE,
                height: AVATAR_SIZE,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                borderRadius: AVATAR_SIZE,
                border: RULE,
                fontFamily: SERIF,
                fontWeight: 400,
                fontSize: 64,
              }}
            >
              {author.name.slice(0, 2).toUpperCase()}
            </div>
          )}
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              flex: 1,
              minWidth: 0,
            }}
          >
            <div
              style={{
                fontFamily: SERIF,
                fontStyle: "italic",
                fontWeight: 400,
                fontSize: 30,
                color: CARD_COLORS.accent,
              }}
            >
              Agent skills by
            </div>
            <div
              style={{
                display: "block",
                fontFamily: SERIF,
                fontWeight: 400,
                fontSize: nameSize(author.name, rank !== null),
                letterSpacing: -2,
                lineHeight: 1.02,
                overflow: "hidden",
                textOverflow: "ellipsis",
                whiteSpace: "nowrap",
              }}
            >
              {author.name}
            </div>
          </div>
        </div>

        {rank ? (
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "flex-end",
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "baseline",
                fontFamily: SERIF,
                fontWeight: 400,
                color: CARD_COLORS.accent,
                lineHeight: 1,
              }}
            >
              <div
                style={{ fontStyle: "italic", fontSize: 54, marginRight: 10 }}
              >
                No.
              </div>
              <div
                style={{
                  fontSize: rank.place < 1000 ? 150 : 108,
                  letterSpacing: -3,
                }}
              >
                {rank.place.toLocaleString("en-US")}
              </div>
            </div>
            <div
              style={{ marginTop: 8, fontSize: 21, color: CARD_COLORS.muted }}
            >
              {`of ${rank.authors.toLocaleString("en-US")} authors, by ${rank.by === "stars" ? "GitHub stars" : "skills"}`}
            </div>
          </div>
        ) : null}
      </div>

      <div style={{ display: "flex", borderTop: RULE, paddingTop: 22 }}>
        {stats.map(({ label, value, unit }, index) => (
          <div
            key={label}
            style={{
              display: "flex",
              flexDirection: "column",
              borderLeft: index > 0 ? HAIRLINE : "none",
              paddingLeft: index > 0 ? 34 : 0,
              paddingRight: 46,
            }}
          >
            <div style={{ fontSize: 21, color: CARD_COLORS.muted }}>
              {label}
            </div>
            <div
              style={{
                display: "flex",
                alignItems: "baseline",
                gap: 10,
                fontFamily: SERIF,
                fontWeight: 400,
                fontSize: 88,
                letterSpacing: -1.5,
                lineHeight: 1.05,
              }}
            >
              {value.toLocaleString("en-US")}
              {unit ? (
                <div
                  style={{
                    fontStyle: "italic",
                    fontSize: 32,
                    letterSpacing: 0,
                    color: CARD_COLORS.muted,
                  }}
                >
                  {unit}
                </div>
              ) : null}
            </div>
          </div>
        ))}
      </div>
    </div>,
    {
      ...size,
      fonts,
      headers: {
        "Cache-Control": avatar ? CACHE_CONTROL : NO_AVATAR_CACHE_CONTROL,
      },
    }
  );
}
