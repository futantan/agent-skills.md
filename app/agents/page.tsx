import { CommandBlock } from "@/components/command-block";
import { CopyTextButton } from "@/components/copy-button";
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

const PROMPT = `Read ${absoluteUrl("/llms.txt")}, then find me a skill for reviewing pull requests. Read its SKILL.md before you suggest it, and give me the install command.`;

const FINDER_SKILL_URL =
  "https://github.com/futantan/agent-skills.md/blob/main/skills/find-agent-skills/SKILL.md";

// What each endpoint in AGENT_ENDPOINTS answers its example with, cut short.
const RESPONSES = [
  `{
  "query": "pdf",
  "page": 1,
  "total": 1163,
  "skills": [
    {
      "id": "openclaw/openclaw/nano-pdf",
      "description": "Edit PDFs with natural-language instructions using the nano-pdf CLI.",
      "stars": 389774,
      "markdownUrl": "${absoluteUrl("/skills/openclaw/openclaw/nano-pdf.md")}",
      "install": "npx skills add openclaw/openclaw --skill nano-pdf"
    },
    …
  ]
}`,
  `{
  "id": "obra/superpowers/brainstorming",
  "author": { "name": "obra", "url": "https://github.com/obra" },
  "repository": {
    "id": "obra/superpowers",
    "stars": 284111,
    "license": "MIT"
  },
  "install": {
    "npm": "npx skills add obra/superpowers --skill brainstorming",
    …
  },
  "alsoIn": [ … ],
  "skillMd": "---\\nname: brainstorming\\ndescription: …"
}`,
  `# brainstorming

> You MUST use this before any creative work…

- Repository: obra/superpowers (★ 284,111, MIT)
- Install: \`npx skills add obra/superpowers --skill brainstorming\`

---

# Brainstorming

You are very good at building. You build what you believe your human partner wants, and that belief is usually thinner than it feels…`,
];

const TERMS = [
  {
    title: "No key",
    text: "Nothing to sign up for. The JSON endpoints answer requests from any origin, so a web page can call them too.",
  },
  {
    title: "Cached",
    text: "Responses are cached for a few minutes. A change on GitHub shows after the repository's next sync.",
  },
  {
    title: "No rate limit yet",
    text: "Please cache what you fetch, so that it can stay that way.",
  },
  {
    title: "Errors",
    text: "A parameter that is not valid answers 400 and an unknown skill 404. The JSON body says why in error.",
  },
];

// One line of a response. A line too long for its column goes on under its own
// indent, and field names stand out from their values, as in an editor.
function ResponseLine({ line }: { line: string }) {
  const indent = line.length - line.trimStart().length;
  return (
    <span
      className="block min-h-5.5 -indent-[2ch]"
      style={{ paddingLeft: `${indent + 2}ch` }}
    >
      {line
        .trimStart()
        .split(/("\w+"(?=:))/)
        .map((part, index) =>
          index % 2 === 1 ? (
            <span key={index} className="text-brand-bright">
              {part}
            </span>
          ) : (
            part
          )
        )}
    </span>
  );
}

export default function AgentsPage() {
  return (
    <div className="min-h-screen bg-background flex flex-col">
      <SiteHeader />

      <main className="flex-1">
        <div className="bg-ink text-ink-foreground">
          <div className="mx-auto container grid gap-x-16 gap-y-10 px-4 py-12 sm:px-6 sm:py-16 lg:grid-cols-[minmax(0,1fr)_30rem] lg:items-center">
            <div className="min-w-0">
              <h1 className="font-display text-[2.5rem] leading-[0.98] font-semibold tracking-[-0.035em] text-balance sm:text-6xl xl:text-7xl">
                Use{" "}
                <span className="whitespace-nowrap">
                  {siteConfig.site.name}
                </span>{" "}
                <span className="text-brand-bright sm:block">
                  from an agent
                </span>
              </h1>
              <p className="mt-5 max-w-xl text-base leading-7 text-ink-foreground/85 sm:text-lg">
                Every skill in the directory is available as JSON and as
                Markdown, with no API key. Point an agent at{" "}
                <a
                  className="font-semibold text-ink-foreground underline decoration-brand-bright/60 underline-offset-4 transition-colors hover:text-brand-bright"
                  href="/llms.txt"
                >
                  llms.txt
                </a>
                , or call the endpoints below.
              </p>
            </div>

            <section
              aria-labelledby="prompt"
              className="rounded-xl bg-card p-5 text-foreground sm:p-6"
            >
              <div className="flex items-center justify-between gap-4">
                <h2
                  className="font-display text-lg font-semibold tracking-tight"
                  id="prompt"
                >
                  Paste this into your agent
                </h2>
                <CopyTextButton kind="Agent prompt" value={PROMPT} />
              </div>
              <p className="mt-4 border-t border-line pt-4 text-[17px] leading-7 wrap-anywhere">
                {PROMPT}
              </p>
            </section>
          </div>
        </div>

        <div className="mx-auto container px-4 sm:px-6">
          <section
            aria-labelledby="skill"
            className="grid gap-x-16 gap-y-6 border-b border-line py-12 lg:grid-cols-2 lg:items-center lg:py-16 xl:grid-cols-[minmax(0,1fr)_44rem]"
          >
            <div>
              <h2
                className="font-display text-3xl leading-tight font-semibold tracking-tight text-foreground"
                id="skill"
              >
                A skill that finds skills
              </h2>
              <p className="mt-3 max-w-[60ch] text-base leading-7 text-foreground/80">
                With find-agent-skills installed, ask your agent to find a skill
                for a task. It searches this directory, reads each candidate and
                asks before it installs one. Read its{" "}
                <a
                  className="font-semibold text-foreground underline decoration-brand/50 underline-offset-4 transition-colors hover:text-brand"
                  href={FINDER_SKILL_URL}
                >
                  SKILL.md
                </a>{" "}
                first.
              </p>
            </div>
            <CommandBlock>
              {
                "npx skills add futantan/agent-skills.md --skill find-agent-skills"
              }
            </CommandBlock>
          </section>

          <ol>
            {AGENT_ENDPOINTS.map((endpoint, index) => (
              <li
                key={endpoint.path}
                className="grid gap-x-16 gap-y-7 border-b border-line py-12 lg:grid-cols-2 lg:py-16 xl:grid-cols-[minmax(0,1fr)_44rem]"
              >
                <div className="min-w-0 lg:sticky lg:top-24 lg:self-start">
                  <h2 className="font-display text-3xl leading-tight font-semibold tracking-tight text-foreground">
                    {endpoint.title}
                  </h2>
                  <p className="mt-3 font-mono text-sm leading-6 wrap-anywhere text-brand">
                    <span className="font-semibold">GET</span> {endpoint.path}
                  </p>
                  <p className="mt-5 max-w-[60ch] text-base leading-7 text-foreground/80">
                    {endpoint.description}
                  </p>
                  <dl className="mt-6 max-w-[60ch] text-[15px] leading-6">
                    {endpoint.parameters.map(({ name, text }) => (
                      <div
                        key={name}
                        className="flex flex-wrap gap-x-4 gap-y-0.5 border-t border-line py-2.5"
                      >
                        <dt className="min-w-16 font-mono text-sm leading-6 font-semibold text-foreground">
                          {name}
                        </dt>
                        <dd className="text-foreground/75">{text}</dd>
                      </div>
                    ))}
                  </dl>
                </div>

                <div className="min-w-0 overflow-hidden rounded-xl bg-ink text-ink-foreground lg:self-start">
                  <CommandBlock label="Request">
                    {`curl "${absoluteUrl(endpoint.example)}"`}
                  </CommandBlock>
                  <div className="border-t border-ink-line px-4 py-4 sm:px-5">
                    <p className="font-mono text-[13px] text-ink-muted">
                      {endpoint.format} response, shortened
                    </p>
                    <pre className="mt-3 font-mono text-[13px] leading-5.5 whitespace-pre-wrap text-ink-foreground/85 wrap-anywhere [font-variant-ligatures:none]">
                      <code>
                        {RESPONSES[index].split("\n").map((line, position) => (
                          <ResponseLine key={position} line={line} />
                        ))}
                      </code>
                    </pre>
                  </div>
                </div>
              </li>
            ))}
          </ol>

          <section
            aria-labelledby="install"
            className="grid gap-x-16 gap-y-6 border-b border-line py-12 lg:grid-cols-2 lg:items-center lg:py-16 xl:grid-cols-[minmax(0,1fr)_44rem]"
          >
            <div>
              <h2
                className="font-display text-3xl leading-tight font-semibold tracking-tight text-foreground"
                id="install"
              >
                Install what you find
              </h2>
              <p className="mt-3 max-w-[60ch] text-base leading-7 text-foreground/80">
                Every result carries its install command, which uses the skills
                CLI.
              </p>
            </div>
            <CommandBlock>
              {"npx skills add {owner}/{repo} --skill {name}"}
            </CommandBlock>
          </section>

          <ul className="grid gap-x-10 gap-y-8 py-12 sm:grid-cols-2 lg:grid-cols-4 lg:py-16">
            {TERMS.map(({ title, text }) => (
              <li key={title}>
                <h3 className="font-display text-lg font-semibold tracking-tight text-foreground">
                  {title}
                </h3>
                <p className="mt-1.5 text-[15px] leading-6 text-foreground/75">
                  {text}
                </p>
              </li>
            ))}
          </ul>
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
