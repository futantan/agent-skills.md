import { fetchIndexableRepos } from "@/lib/browse-queries";
import { buildLlmsTxt } from "@/lib/llms-txt";

export const dynamic = "force-dynamic";

export async function GET() {
  return new Response(buildLlmsTxt(await fetchIndexableRepos()), {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
    },
  });
}
