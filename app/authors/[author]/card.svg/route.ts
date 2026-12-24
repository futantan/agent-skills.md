import { buildAuthorCardSvg } from "@/lib/author-showcase";
import { fetchAuthorPage } from "@/lib/browse-queries";

const REVALIDATE_SECONDS = 3600;

// GitHub's image proxy keeps a card for as long as max-age says.
const CARD_CACHE_CONTROL = `public, max-age=${REVALIDATE_SECONDS}, s-maxage=${REVALIDATE_SECONDS}, stale-while-revalidate=86400`;
// An author whose first repository was just submitted shows up sooner.
const MISSING_CACHE_CONTROL = "public, max-age=300, s-maxage=300";

function notListed() {
  return new Response("This author is not listed on agent-skills.md.\n", {
    status: 404,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": MISSING_CACHE_CONTROL,
    },
  });
}

function decode(value: string) {
  try {
    return decodeURIComponent(value);
  } catch {
    return null;
  }
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ author: string }> }
) {
  const slug = decode((await params).author);
  const author = slug ? await fetchAuthorPage(slug) : null;
  if (!author) {
    return notListed();
  }

  return new Response(
    buildAuthorCardSvg({
      slug: author.slug,
      name: author.name,
      totals: author.totals,
      copiedBy: author.copies.repositoryCount,
      rank: author.rank,
    }),
    {
      headers: {
        "Content-Type": "image/svg+xml; charset=utf-8",
        "Cache-Control": CARD_CACHE_CONTROL,
      },
    }
  );
}
