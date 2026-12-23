import { env } from "@/env";

export const dynamic = "force-dynamic";

// IndexNow engines fetch this to check that a submission's key is the site's.
export function GET() {
  return env.INDEXNOW_KEY
    ? new Response(env.INDEXNOW_KEY, {
        headers: { "Content-Type": "text/plain; charset=utf-8" },
      })
    : new Response(null, { status: 404 });
}
