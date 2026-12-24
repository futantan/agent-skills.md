import { serverClient } from "@/lib/api/orpc.server";
import { apiJson, toApiSkill } from "@/lib/api/public-api";
import { findMovedSkillId } from "@/lib/skill-facts-queries";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string[] }> }
) {
  const id = decodeURIComponent((await params).id.join("/"));
  const skill = await serverClient.skills.find({ id });
  if (!skill) {
    return apiJson({ error: `No skill with id "${id}".` }, 404);
  }
  const [copyRepos, movedId] = await Promise.all([
    serverClient.skills.copyRepos({ id: skill.id, repoUrl: skill.repoUrl }),
    findMovedSkillId(skill),
  ]);
  return apiJson(toApiSkill(skill, copyRepos, movedId));
}
