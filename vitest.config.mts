import { fileURLToPath } from "node:url";
import { configDefaults, defineConfig } from "vitest/config";

// Hidden directories hold build output and tool state (.next, .amp), never
// tests. Searching them took longer than running the suite.
const exclude = [...configDefaults.exclude, "**/.*/**"];

// Tests of pure functions: no module mocks, stubbed globals or fake timers.
// They share a worker, which saves a fresh environment per file. A new test
// file is isolated until it is added here.
const stateless = [
  "app/reports/state-of-agent-skills/stats.test.ts",
  "app/skills/popular/topics.test.ts",
  "lib/api/public-api.test.ts",
  "lib/author-showcase.test.ts",
  "lib/badge.test.ts",
  "lib/collections.test.ts",
  "lib/indexable-first.test.ts",
  "lib/related-skills.test.ts",
  "lib/search-filter.test.ts",
  "lib/skill-facts.test.ts",
  "lib/skill-markdown.test.ts",
  "lib/skill-md-check.test.ts",
  "lib/skill-names.test.ts",
  "lib/skill-path.test.ts",
  "lib/skill-selection.test.ts",
  "lib/skill-seo.test.ts",
  "lib/skill-sync.test.ts",
  "lib/skills-pagination.test.ts",
  "lib/structured-data.test.ts",
  "lib/timed-cache.test.ts",
];

export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL(".", import.meta.url)) },
  },
  test: {
    exclude,
    projects: [
      {
        extends: true,
        test: { name: "isolated", exclude: [...exclude, ...stateless] },
      },
      {
        extends: true,
        test: { name: "shared", include: stateless, isolate: false },
      },
    ],
  },
});
