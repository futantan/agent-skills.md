import { serverClient } from "@/lib/api/orpc.server";
import { apiJson, toApiSkill } from "@/lib/api/public-api";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string[] }> }
) {
  const id = decodeURIComponent((await params).id.join("/"));
  const skill = await serverClient.skills.find({ id });
  return skill
    ? apiJson(toApiSkill(skill))
    : apiJson({ error: `No skill with id "${id}".` }, 404);
}
