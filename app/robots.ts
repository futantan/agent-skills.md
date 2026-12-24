import { absoluteUrl } from "@/lib/site-config";
import { PUBLIC_API_PATH } from "@/lib/skill-seo";
import type { MetadataRoute } from "next";

export const revalidate = 3600;

// The crawlers behind ChatGPT, Claude, Perplexity and Gemini. A crawler that
// finds a group with its own name ignores the "*" group, so naming them here
// states that they are welcome and keeps one set of rules for everyone.
const AI_CRAWLERS = [
  "GPTBot",
  "OAI-SearchBot",
  "ChatGPT-User",
  "ClaudeBot",
  "Claude-SearchBot",
  "Claude-User",
  "PerplexityBot",
  "Perplexity-User",
  "Google-Extended",
];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: ["*", ...AI_CRAWLERS],
      // The longer match wins, so the public API stays open under /api/.
      allow: ["/", PUBLIC_API_PATH],
      // The last two are the addresses the site's own links fetch ahead of a
      // click. A crawler that renders a page would spend its visits on them.
      disallow: ["/api/", "/rpc", "/*?_rsc=", "/*&_rsc="],
    },
    sitemap: absoluteUrl("/sitemap.xml"),
  };
}
