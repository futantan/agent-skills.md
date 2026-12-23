import type { ReactNode } from "react";

export type GuideSection = {
  // The h2's id, used by the table of contents.
  id: string;
  title: string;
  body: ReactNode;
};

export type GuideSource = {
  title: string;
  url: string;
};

export type Guide = {
  slug: string;
  // The page's h1.
  title: string;
  // For <title>, without the site name.
  metaTitle: string;
  description: string;
  // The lead paragraph, also shown on the index.
  summary: string;
  minutes: number;
  sections: GuideSection[];
  // The primary documentation every claim was checked against.
  sources: GuideSource[];
};
