import { serverClient } from "@/lib/api/orpc.server";
import { apiJson, toApiSkillSummary } from "@/lib/api/public-api";
import * as z from "zod";

const searchInput = z.object({
  q: z.string().trim().max(200).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

export async function GET(request: Request) {
  const input = searchInput.safeParse(
    Object.fromEntries(new URL(request.url).searchParams)
  );
  if (!input.success) {
    return apiJson(
      {
        error: input.error.issues
          .map(({ path, message }) => `${path.join(".")}: ${message}`)
          .join("; "),
      },
      400
    );
  }

  const { q, page, limit } = input.data;
  const result = await serverClient.skills.search({
    query: q || undefined,
    page,
    pageSize: limit,
  });

  return apiJson({
    query: q ?? "",
    page: result.page,
    limit: result.pageSize,
    total: result.total,
    totalPages: result.totalPages,
    didYouMean: result.didYouMean,
    skills: result.items.map(toApiSkillSummary),
  });
}
