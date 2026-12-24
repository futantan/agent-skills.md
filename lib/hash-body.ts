import { createHash } from "node:crypto";

// Apart from lib/skill-selection.ts, which the SKILL.md validator loads in the
// browser: node:crypto would bring a polyfill of 105 KB with it.
export function hashBody(text: string) {
  return createHash("sha256").update(text).digest("hex");
}
