import { agentSkillsVsMcp } from "@/lib/guides-agent-skills-vs-mcp";
import { installAgentSkills } from "@/lib/guides-install-agent-skills";
import { skillMdFormat } from "@/lib/guides-skill-md-format";
import { skillMdVsAgentsMd } from "@/lib/guides-skill-md-vs-agents-md";
import type { Guide } from "@/lib/guides-types";
import { whatAreAgentSkills } from "@/lib/guides-what-are-agent-skills";

export type { Guide } from "@/lib/guides-types";

// The day every guide was last checked against its sources.
export const GUIDES_REVIEWED = "2026-12-24";

export const GUIDES_PATH = "/guides";

// In reading order.
export const GUIDES: Guide[] = [
  whatAreAgentSkills,
  skillMdFormat,
  installAgentSkills,
  skillMdVsAgentsMd,
  agentSkillsVsMcp,
];

export function guidePath(slug: string) {
  return `${GUIDES_PATH}/${slug}`;
}

export function findGuide(slug: string) {
  return GUIDES.find((guide) => guide.slug === slug);
}

// For the sitemap: the index, then each guide.
export const GUIDE_PATHS: string[] = [
  GUIDES_PATH,
  ...GUIDES.map((guide) => guidePath(guide.slug)),
];
