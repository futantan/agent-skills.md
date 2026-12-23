import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { AGENT_ENDPOINTS } from "@/lib/agent-docs";
import { pageMetadata } from "@/lib/page-metadata";
import { absoluteUrl, siteConfig } from "@/lib/site-config";
import type { Metadata } from "next";

const DESCRIPTION =
  "Search Agent Skills and read any SKILL.md from an AI agent: a JSON API, a Markdown version of every skill page and an llms.txt, with no API key.";

export const metadata: Metadata = {
  ...pageMetadata({
    title: "Agent Skills API, Markdown and llms.txt for AI Agents",
    description: DESCRIPTION,
    path: "/agents",
  }),
  alternates: { canonical: "/agents" },
};

function Code({ children }: { children: string }) {
  return (
    <pre className="overflow-x-auto rounded-2xl bg-[#f4f4f4] px-4 py-3.5 font-mono text-sm leading-6 text-foreground">
      <code>{children}</code>
    </pre>
  );
}

export default function AgentsPage() {
  return (
    <div className="min-h-screen bg-background flex flex-col">
      <SiteHeader />

      <main className="relative flex-1">
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <div className="absolute inset-x-0 top-0 h-72 bg-[radial-gradient(circle_at_top,rgba(56,189,248,0.16),transparent_65%)]" />
        </div>

        <div className="relative mx-auto w-full max-w-3xl px-6 py-14 sm:py-20">
          <p className="font-mono text-xs uppercase tracking-[0.3em] text-muted-foreground">
            For AI agents
          </p>
          <h1 className="mt-4 text-3xl font-semibold tracking-tight text-foreground sm:text-5xl">
            Use {siteConfig.site.name} from an agent
          </h1>
          <p className="mt-4 text-base leading-7 text-muted-foreground">
            Every skill in the directory is available as JSON and as Markdown,
            with no API key. Point an agent at{" "}
            <a
              className="font-semibold text-foreground underline decoration-primary/40 underline-offset-4 transition hover:text-primary"
              href="/llms.txt"
            >
              llms.txt
            </a>
            , or call the endpoints below.
          </p>

          <ol className="mt-12 space-y-10">
            {AGENT_ENDPOINTS.map((endpoint, index) => (
              <li key={endpoint.path} className="flex gap-4">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-primary/40 bg-primary/10 text-xs font-semibold text-primary">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <div className="min-w-0 flex-1">
                  <h2 className="text-lg font-semibold text-foreground">
                    {endpoint.title}
                  </h2>
                  <p className="mt-1 font-mono text-xs break-all text-muted-foreground">
                    GET {endpoint.path}
                  </p>
                  <p className="mt-3 text-sm leading-6 text-muted-foreground">
                    {endpoint.description}
                  </p>
                  <div className="mt-4">
                    <Code>{`curl "${absoluteUrl(endpoint.example)}"`}</Code>
                  </div>
                </div>
              </li>
            ))}
          </ol>

          <section className="mt-14 rounded-2xl border border-border/40 bg-card/50 p-6">
            <h2 className="text-lg font-semibold text-foreground">
              Install what you find
            </h2>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              Every result carries its install command, which uses the skills
              CLI.
            </p>
            <div className="mt-4">
              <Code>{"npx skills add {owner}/{repo} --skill {name}"}</Code>
            </div>
          </section>

          <p className="mt-8 text-sm leading-6 text-muted-foreground">
            Responses are cached for a few minutes and the API has no rate limit
            yet, so please cache what you fetch.
          </p>
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
