import type { NextConfig } from "next";

const SKILL_MARKDOWN = "/md/skills/:id";

const nextConfig: NextConfig = {
  experimental: {
    // Seconds the browser keeps a page it has shown, so going back to it by a
    // link needs no request. The server caches most lists as long.
    staleTimes: { dynamic: 300 },
    // The stylesheet travels inside the page: most readers open one page from
    // a link, and on a phone they waited for a second request to see any text.
    inlineCss: true,
  },
  async rewrites() {
    return {
      // Before the skill page, which would otherwise take both.
      beforeFiles: [
        { source: "/skills/:id(.+)\\.md", destination: SKILL_MARKDOWN },
        {
          // /skills/new and /skills/popular are lists, not skills.
          source: "/skills/:id((?!(?:new|popular)$).+)",
          has: [{ type: "header", key: "accept", value: ".*text/markdown.*" }],
          destination: SKILL_MARKDOWN,
        },
      ],
      afterFiles: [],
      fallback: [],
    };
  },
};

export default nextConfig;
