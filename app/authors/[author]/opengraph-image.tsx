import {
  authorCardStats,
  authorPath,
  avatarAtSize,
  CARD_COLORS,
  rankText,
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

const AVATAR_SIZE = 168;

const FONTS = [
  { name: "Figtree", file: "Figtree-Bold.ttf", weight: 700 },
  { name: "Figtree", file: "Figtree-Medium.ttf", weight: 500 },
  { name: "Geist Mono", file: "GeistMono-Medium.ttf", weight: 500 },
] as const;

// The site's own typefaces. Without the files the card falls back to the
// font next/og ships, which is better than no card.
async function loadFonts() {
  try {
    return await Promise.all(
      FONTS.map(async ({ name, file, weight }) => ({
        name,
        weight,
        style: "normal" as const,
        data: await readFile(join(process.cwd(), "public", "fonts", file)),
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

function nameSize(name: string) {
  const length = Array.from(name).length;
  if (length <= 10) {
    return 104;
  }
  if (length <= 16) {
    return 84;
  }
  return length <= 24 ? 64 : 50;
}

const MONO = {
  fontFamily: "Geist Mono",
  fontWeight: 500,
  textTransform: "uppercase",
} as const;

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
  const rank = rankText(author.rank);
  const address = `${siteConfig.site.url.replace(/^https:\/\//, "")}${authorPath(author.slug)}`;

  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        position: "relative",
        padding: "54px 68px 50px 76px",
        backgroundColor: CARD_COLORS.background,
        color: CARD_COLORS.text,
        fontFamily: "Figtree",
        fontWeight: 500,
      }}
    >
      <div
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          // A percentage would measure the padded box, not the card.
          ...size,
          backgroundImage:
            "linear-gradient(to right, rgba(255,255,255,0.055) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.055) 1px, transparent 1px)",
          backgroundSize: "48px 48px",
        }}
      />
      <div
        style={{
          position: "absolute",
          top: -420,
          right: -320,
          width: 1000,
          height: 1000,
          backgroundImage:
            "radial-gradient(circle, rgba(70,236,213,0.34), rgba(70,236,213,0) 68%)",
        }}
      />
      <div
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          width: 12,
          height: size.height,
          backgroundColor: CARD_COLORS.accent,
        }}
      />

      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          fontSize: 20,
          letterSpacing: 4,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 22 }}>
          <div
            style={{
              fontSize: 30,
              fontWeight: 700,
              letterSpacing: -0.5,
            }}
          >
            {siteConfig.site.name}
          </div>
          <div
            style={{
              width: 2,
              height: 26,
              backgroundColor: "rgba(255,255,255,0.22)",
            }}
          />
          <div style={{ ...MONO, color: CARD_COLORS.muted }}>
            Agent skills author
          </div>
        </div>
        {rank ? (
          <div
            style={{
              ...MONO,
              display: "flex",
              color: CARD_COLORS.background,
              backgroundColor: CARD_COLORS.accent,
              borderRadius: 999,
              padding: "10px 24px",
              letterSpacing: 3,
            }}
          >
            {rank}
          </div>
        ) : null}
      </div>

      <div style={{ display: "flex", alignItems: "center", gap: 40 }}>
        {avatar ? (
          <img
            alt=""
            height={AVATAR_SIZE}
            src={avatar}
            style={{
              borderRadius: 40,
              border: "4px solid rgba(255,255,255,0.16)",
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
              borderRadius: 40,
              border: "4px solid rgba(255,255,255,0.16)",
              backgroundColor: "rgba(255,255,255,0.08)",
              fontSize: 68,
              fontWeight: 700,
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
              display: "block",
              fontSize: nameSize(author.name),
              fontWeight: 700,
              letterSpacing: -2,
              lineHeight: 1.08,
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
            }}
          >
            {author.name}
          </div>
          <div
            style={{
              ...MONO,
              textTransform: "none",
              marginTop: 14,
              fontSize: 26,
              color: CARD_COLORS.muted,
            }}
          >
            {address}
          </div>
        </div>
      </div>

      <div
        style={{
          display: "flex",
          alignItems: "flex-end",
          justifyContent: "space-between",
          borderTop: "2px solid rgba(255,255,255,0.14)",
          paddingTop: 30,
        }}
      >
        <div style={{ display: "flex", gap: 64 }}>
          {stats.map(({ label, value, unit }) => (
            <div
              key={label}
              style={{ display: "flex", flexDirection: "column" }}
            >
              <div
                style={{
                  ...MONO,
                  fontSize: 19,
                  letterSpacing: 3,
                  color: CARD_COLORS.muted,
                }}
              >
                {label}
              </div>
              <div
                style={{
                  display: "flex",
                  alignItems: "baseline",
                  gap: 10,
                  marginTop: 6,
                  fontSize: 78,
                  fontWeight: 700,
                  letterSpacing: -2,
                  lineHeight: 1.05,
                }}
              >
                {value.toLocaleString("en-US")}
                {unit ? (
                  <div
                    style={{
                      fontSize: 26,
                      fontWeight: 500,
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
