export const siteConfig = {
  site: {
    name: "Agent-Skills.md",
    url: "https://agent-skills.md",
    title: "Find awesome Agent Skills",
    description:
      "Agent-Skills.md is an agent skills marketplace, to find the right agent skills for you.",
  },
};

export function absoluteUrl(path: string) {
  return `${siteConfig.site.url}${path}`;
}
