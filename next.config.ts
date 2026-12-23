import type { NextConfig } from "next";

const SKILL_MARKDOWN = "/md/skills/:id";

const nextConfig: NextConfig = {
  async rewrites() {
    return {
      // Before the skill page, which would otherwise take both.
      beforeFiles: [
        { source: "/skills/:id(.+)\\.md", destination: SKILL_MARKDOWN },
        {
          source: "/skills/:id(.+)",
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
