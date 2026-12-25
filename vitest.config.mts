import { fileURLToPath } from "node:url";
import { configDefaults, defineConfig } from "vitest/config";

// Hidden directories hold build output and tool state (.next, .amp), never
// tests. Searching them took longer than running the suite.
const exclude = [...configDefaults.exclude, "**/.*/**"];

export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL(".", import.meta.url)) },
  },
  test: { exclude },
});
