import { serverClient } from "@/lib/api/orpc.server";
import { absoluteUrl } from "@/lib/site-config";
import { findMovedSkillId } from "@/lib/skill-facts-queries";
import { skillMarkdown } from "@/lib/skill-markdown";
import { skillIndexing, skillMarkdownPath } from "@/lib/skill-seo";

// Reached through the rewrites in next.config.ts: /skills/{id}.md, and
// /skills/{id} for a client that asks for text/markdown.
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string[] }> }
) {
  const id = decodeURIComponent((await params).id.join("/"));
  // The rewrite cuts ".md" off, and one skill id ends in it.
  const skill =
    (await serverClient.skills.find({ id })) ??
    (await serverClient.skills.find({ id: `${id}.md` }));
  if (!skill) {
    return new Response("Skill not found.\n", {
      status: 404,
      headers: { "Content-Type": "text/plain; charset=utf-8" },
    });
  }

  // As on the HTML page: a skill its owner moved to another repository
  // answers with the address of the new one.
  const movedId = await findMovedSkillId(skill);
  if (movedId) {
    return Response.redirect(absoluteUrl(skillMarkdownPath(movedId)), 308);
  }

  // Search engines get the same answer as on the HTML page: a canonical to it
  // or to the primary copy, or noindex.
  const { alternates } = skillIndexing({
    id: skill.id,
    indexable: skill.indexable,
    primaryId: skill.primaryId,
  });

  const copyRepos = await serverClient.skills.copyRepos({
    id: skill.id,
    repoUrl: skill.repoUrl,
  });

  return new Response(skillMarkdown(skill, copyRepos), {
    headers: {
      "Content-Type": "text/markdown; charset=utf-8",
      "Cache-Control": "public, s-maxage=86400, stale-while-revalidate=604800",
      Vary: "Accept",
      ...(alternates
        ? { Link: `<${absoluteUrl(alternates.canonical)}>; rel="canonical"` }
        : { "X-Robots-Tag": "noindex" }),
    },
  });
}
