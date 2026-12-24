import { siteConfig } from "@/lib/site-config";
import type { Metadata } from "next";

export const NOINDEX = { index: false, follow: true } as const;

type PageMetadataInput = {
  // Without the site name; the root layout's title template appends it.
  title: string;
  description: string;
  path: string;
  type?: "website" | "article" | "profile";
  // A 1200x630 card of the page's own; the site's image when left out.
  image?: { path: string; alt: string };
};

// A page that sets openGraph or twitter replaces the root layout's whole
// object, image included, so every page builds both from here.
export function pageMetadata({
  title,
  description,
  path,
  type = "website",
  image,
}: PageMetadataInput): Metadata {
  const ownImage = image && [
    { url: image.path, width: 1200, height: 630, alt: image.alt },
  ];
  return {
    title,
    description,
    openGraph: {
      title,
      description,
      url: path,
      type,
      siteName: siteConfig.site.name,
      images: ownImage ?? ["/opengraph-image.png"],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: ownImage ?? ["/twitter-image.png"],
    },
  };
}

type HubMetadataInput = {
  title: string;
  description: string;
  // null for a page number that does not parse.
  page: number | null;
  buildPath: (page: number) => string;
};

// Each page of a paginated hub is its own canonical URL.
export function hubMetadata({
  title,
  description,
  page,
  buildPath,
}: HubMetadataInput): Metadata {
  if (!page) {
    return { robots: NOINDEX };
  }
  const path = buildPath(page);
  return {
    ...pageMetadata({
      title: page > 1 ? `${title}, Page ${page}` : title,
      description,
      path,
    }),
    alternates: { canonical: path },
  };
}
