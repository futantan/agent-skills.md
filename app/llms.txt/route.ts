import { fetchIndexableRepos } from "@/lib/browse-queries";
import { buildLlmsTxt } from "@/lib/llms-txt";
import { fetchSkillNameIndex } from "@/lib/skill-name-queries";

export const dynamic = "force-dynamic";

export async function GET() {
  const [repos, skillNames] = await Promise.all([
    fetchIndexableRepos(),
    fetchSkillNameIndex(),
  ]);
  return new Response(buildLlmsTxt(repos, skillNames), {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
    },
  });
}
