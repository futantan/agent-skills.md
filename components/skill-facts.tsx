import type { SkillChecklist, SkillFacts } from "@/lib/skill-facts";
import { isRealLicense } from "@/lib/skill-seo";
import { Check, Minus } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

const CARD = "rounded-2xl border border-border/40 bg-muted/20 p-4 sm:p-5";
const LABEL =
  "text-[11px] font-semibold uppercase tracking-[0.22em] wrap-break-word text-muted-foreground";
const LINK =
  "text-foreground/80 underline decoration-border underline-offset-4 transition-colors hover:text-primary hover:decoration-primary/50";
const CHIP =
  "inline-flex max-w-full rounded-md border border-border/50 bg-background/60 px-1.5 py-0.5 font-mono text-xs break-all text-foreground/80";

// How many names a row lists before it counts the rest.
const CHIPS_SHOWN = 8;

type SkillFactsProps = {
  skillName: string;
  description: string;
  facts: SkillFacts;
  checklist: SkillChecklist | null;
  repoLicense: string | null;
  copyRepoCount: number;
  createdAt: Date | string;
  updatedAt: Date | string;
  // Null when no SKILL.md is stored.
  bodyFetchedAt: Date | string | null;
  className?: string;
};

const comparable = (text: string) =>
  text.replace(/\s+/g, " ").trim().toLowerCase();

const number = (value: number) => value.toLocaleString("en-US");

const plural = (value: number, singular: string, many = `${singular}s`) =>
  value === 1 ? singular : many;

function Day({ value }: { value: Date | string }) {
  const date = new Date(value);
  return (
    <time dateTime={date.toISOString().slice(0, 10)}>
      {date.toLocaleDateString("en-US", {
        day: "numeric",
        month: "short",
        year: "numeric",
        timeZone: "UTC",
      })}
    </time>
  );
}

function Chips({ items }: { items: string[] }) {
  const rest = items.length - CHIPS_SHOWN;
  return (
    <span className="flex flex-wrap items-center gap-1.5">
      {items.slice(0, CHIPS_SHOWN).map((item) => (
        <span key={item} className={CHIP}>
          {item}
        </span>
      ))}
      {rest > 0 ? (
        <span className="text-xs text-muted-foreground">
          and {number(rest)} more
        </span>
      ) : null}
    </span>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid gap-x-4 gap-y-1 py-2.5 sm:grid-cols-[8.5rem_minmax(0,1fr)]">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="min-w-0 text-sm wrap-break-word text-foreground">
        {children}
      </dd>
    </div>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <div className="flex flex-col-reverse gap-0.5 bg-background/70 px-3 py-3">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="text-xl font-semibold tracking-tight text-foreground tabular-nums">
        {value}
      </dd>
    </div>
  );
}

function Checklist({ checklist }: { checklist: SkillChecklist }) {
  return (
    <div className={CARD} id="checklist">
      <div className="flex items-baseline justify-between gap-3">
        <h3 className={LABEL}>Documentation checklist</h3>
        <p className="shrink-0 text-sm font-semibold text-foreground tabular-nums">
          {checklist.passed} of {checklist.total}
        </p>
      </div>
      <div aria-hidden="true" className="mt-3 flex gap-1">
        {checklist.items.map((item) => (
          <span
            key={item.id}
            className={`h-1 flex-1 rounded-full ${
              item.passed ? "bg-primary" : "bg-border"
            }`}
          />
        ))}
      </div>
      <ul className="mt-3 divide-y divide-border/40">
        {checklist.items.map((item) => (
          <li key={item.id} className="flex gap-3 py-2.5">
            <span
              aria-hidden="true"
              className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${
                item.passed
                  ? "bg-primary/15 text-primary"
                  : "border border-border text-muted-foreground"
              }`}
            >
              {item.passed ? (
                <Check className="h-3 w-3" strokeWidth={3} />
              ) : (
                <Minus className="h-3 w-3" />
              )}
            </span>
            <div className="min-w-0">
              <p
                className={`text-sm font-medium ${
                  item.passed ? "text-foreground" : "text-muted-foreground"
                }`}
              >
                <span className="sr-only">
                  {item.passed ? "Met: " : "Not met: "}
                </span>
                {item.label}
              </p>
              <p className="mt-0.5 text-xs leading-5 wrap-break-word text-muted-foreground">
                {item.reason}
              </p>
            </div>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-xs leading-5 text-muted-foreground">
        Checks how the skill is documented, from its SKILL.md alone. It does not
        run the skill and is not a security review.{" "}
        <Link className={LINK} href="/methodology#checklist">
          How each check is decided
        </Link>
      </p>
    </div>
  );
}

// Facts computed from the stored SKILL.md and the row beside it, and the
// documentation checklist. A skill without a stored file keeps the facts that
// do not need one.
export function SkillFactsSection({
  skillName,
  description,
  facts,
  checklist,
  repoLicense,
  copyRepoCount,
  createdAt,
  updatedAt,
  bodyFetchedAt,
  className = "",
}: SkillFactsProps) {
  const { body, folder, trigger } = facts;
  const frontmatter = body?.frontmatter;
  // A description that is one "Use when…" sentence is already in the header.
  const showTrigger =
    trigger !== null && comparable(trigger) !== comparable(description);
  const repositoryLicense = isRealLicense(repoLicense) ? repoLicense : null;
  const storedOn = body ? bodyFetchedAt : null;

  return (
    <section
      aria-labelledby="skill-facts-heading"
      className={`flex flex-col gap-4 ${className}`}
    >
      <div>
        <h2
          className="text-lg font-semibold text-foreground"
          id="skill-facts-heading"
        >
          Skill facts
        </h2>
        <p className="mt-2 text-sm text-muted-foreground">
          {body ? (
            <>
              What the SKILL.md of {skillName} contains, counted from the copy
              stored here
              {storedOn ? (
                <>
                  {" "}
                  on <Day value={storedOn} />
                </>
              ) : null}
              .
            </>
          ) : (
            <>What this directory records about {skillName}.</>
          )}
        </p>
      </div>

      <div
        className={`grid gap-4 ${checklist ? "xl:grid-cols-2" : ""} items-start`}
      >
        <div className={CARD}>
          {showTrigger ? (
            <div className="mb-4">
              <h3 className={LABEL}>Use it when</h3>
              <p className="mt-2 border-l-2 border-primary/40 pl-3 text-sm leading-6 wrap-break-word text-foreground">
                {trigger}
              </p>
            </div>
          ) : null}

          {body ? (
            <dl className="mb-2 grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-border/40 bg-border/40 sm:grid-cols-4 xl:grid-cols-2 2xl:grid-cols-4">
              <Stat
                label={`${plural(body.words, "word")}, about ${number(body.readingMinutes)} min`}
                value={number(body.words)}
              />
              <Stat
                label={plural(body.lines, "line")}
                value={number(body.lines)}
              />
              <Stat
                label={plural(body.sections, "section")}
                value={number(body.sections)}
              />
              <Stat
                label={plural(body.codeBlocks, "code block")}
                value={number(body.codeBlocks)}
              />
            </dl>
          ) : null}

          <dl className="divide-y divide-border/40">
            {body && body.codeLanguages.length > 0 ? (
              <Row label="Code languages">
                <Chips items={body.codeLanguages} />
              </Row>
            ) : null}
            {body && body.referencedFiles.length > 0 ? (
              <Row label="Files referenced">
                <Chips items={body.referencedFiles} />
              </Row>
            ) : null}
            {frontmatter && frontmatter.fields.length > 0 ? (
              <Row label="Frontmatter fields">
                <Chips items={frontmatter.fields} />
              </Row>
            ) : null}
            {frontmatter && frontmatter.allowedTools.length > 0 ? (
              <Row label="Allowed tools">
                <Chips items={frontmatter.allowedTools} />
              </Row>
            ) : null}
            {frontmatter?.compatibility ? (
              <Row label="Compatibility">{frontmatter.compatibility}</Row>
            ) : null}
            {frontmatter?.version ? (
              <Row label="Version">
                <span className="font-mono text-xs">{frontmatter.version}</span>
              </Row>
            ) : null}
            {frontmatter?.license || repositoryLicense ? (
              <Row label="License">
                {frontmatter?.license ? (
                  <span className="block">
                    {frontmatter.license}{" "}
                    <span className="text-muted-foreground">
                      (in the frontmatter)
                    </span>
                  </span>
                ) : null}
                {repositoryLicense ? (
                  <span className="block">
                    {repositoryLicense}{" "}
                    <span className="text-muted-foreground">
                      (repository, per GitHub)
                    </span>
                  </span>
                ) : null}
              </Row>
            ) : null}
            {folder !== null ? (
              <Row label="Folder">
                {folder ? (
                  <span className="font-mono text-xs break-all">{folder}</span>
                ) : (
                  "Repository root"
                )}
              </Row>
            ) : null}
            {copyRepoCount > 0 ? (
              <Row label="Copies">
                <a className={LINK} href="#also-in">
                  {number(copyRepoCount)} other{" "}
                  {plural(copyRepoCount, "repository", "repositories")}
                </a>
              </Row>
            ) : null}
            <Row label="Listed since">
              <Day value={createdAt} />
            </Row>
            <Row label="Last synced">
              <Day value={updatedAt} />
            </Row>
          </dl>
        </div>

        {checklist ? <Checklist checklist={checklist} /> : null}
      </div>
    </section>
  );
}
