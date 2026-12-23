// The container's health check asks this. It answers without the database, so
// a database outage does not make the orchestrator restart the app. Rendered
// once at build time: `builtAt` says which build is serving.
export const dynamic = "force-static";

const builtAt = new Date().toISOString();

export function GET() {
  return Response.json({ ok: true, builtAt });
}
