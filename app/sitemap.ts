import { fetchIndexableRepos, fetchSitemapSkills } from "@/lib/browse-queries";
import { COLLECTION_PATHS } from "@/lib/collections";
import { GUIDE_PATHS } from "@/lib/guides";
import { absoluteUrl } from "@/lib/site-config";
import { repoPath, skillPath } from "@/lib/skill-seo";
import type { MetadataRoute } from "next";

export const dynamic = "force-dynamic";

const HUB_PATHS = [
  "/",
  "/skills",
  "/repos",
  "/authors",
  "/tags",
  "/categories",
  "/agents",
  ...COLLECTION_PATHS,
  ...GUIDE_PATHS,
  "/reports/state-of-agent-skills",
  "/methodology",
  "/about",
  "/contact",
];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [skillRows, repoRows] = await Promise.all([
    fetchSitemapSkills(),
    fetchIndexableRepos(),
  ]);
  const skills = skillRows.map(({ id, lastModified }) => ({
    url: absoluteUrl(skillPath(id)),
    lastModified: new Date(lastModified),
  }));
  const repos = repoRows.map(({ id, lastModified }) => ({
    url: absoluteUrl(repoPath(id)),
    lastModified: new Date(lastModified),
  }));
  // Math.max of nothing is -Infinity, which is not a date.
  const lastModified =
    skills.length > 0
      ? new Date(
          Math.max(...skills.map((skill) => skill.lastModified.getTime()))
        )
      : undefined;

  return [
    ...HUB_PATHS.map((path) => ({ url: absoluteUrl(path), lastModified })),
    ...repos,
    ...skills,
  ];
}
