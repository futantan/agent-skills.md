import type { SkillChecklist, SkillFacts } from "@/lib/skill-facts";
import { isRealLicense } from "@/lib/skill-seo";
import { Check, ChevronDown, Minus } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

const CARD = "rounded-xl border border-line bg-card p-4 sm:p-5";
const LABEL =
  "font-display text-base font-semibold tracking-tight wrap-break-word text-foreground";
const LINK =
  "text-foreground/80 underline decoration-border underline-offset-4 transition-colors hover:text-brand hover:decoration-brand/50";
const CHIP =
  "inline-flex max-w-full rounded-md bg-foreground/5 px-1.5 py-0.5 font-mono text-xs break-all text-foreground/80";

// How many names a row lists before it counts the rest.
const CHIPS_SHOWN = 8;

// A longer clause is most of the description again, which the header has in
// full, so it waits in the folded part.
const TRIGGER_SHOWN_LENGTH = 300;

type SkillFactsProps = {
  // The paragraph from skillAnswer, and the command inside it.
  answer: string;
  // Null for a skill that was removed from its repository.
  installCommand: string | null;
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
    <div className="flex flex-col-reverse gap-0.5 bg-card px-3 py-3">
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="font-display text-2xl font-semibold tracking-tight text-foreground tabular-nums">
        {value}
      </dd>
    </div>
  );
}

function Trigger({ text }: { text: string }) {
  return (
    <div>
      <h3 className={LABEL}>Use it when</h3>
      <p className="mt-1.5 max-w-[72ch] text-[15px] leading-6 wrap-break-word text-foreground/80">
        {text}
      </p>
    </div>
  );
}

function Checklist({ checklist }: { checklist: SkillChecklist }) {
  return (
    <div className="scroll-mt-20" id="checklist">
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
      <ul className="mt-3 divide-y divide-line">
        {checklist.items.map((item) => (
          <li key={item.id} className="flex gap-3 py-2.5">
            <span
              aria-hidden="true"
              className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${
                item.passed
                  ? "bg-brand text-white"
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

// What this site can say about a skill in its own words, set above the copied
// SKILL.md: a paragraph that answers who, what and how, when to use it, and the
// size of the file. The other facts and the documentation checklist are folded
// in place, so the SKILL.md stays close. A skill without a stored file keeps
// the facts that do not need one.
export function SkillFactsSection({
  answer,
  installCommand,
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
  const ownTrigger =
    trigger !== null && comparable(trigger) !== comparable(description)
      ? trigger
      : null;
  const triggerFolded =
    ownTrigger !== null && ownTrigger.length > TRIGGER_SHOWN_LENGTH;
  const repositoryLicense = isRealLicense(repoLicense) ? repoLicense : null;
  const storedOn = body ? bodyFetchedAt : null;
  const [beforeCommand, afterCommand] = installCommand
    ? answer.split(installCommand)
    : [answer, ""];

  const rows = (
    <dl className="divide-y divide-line">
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
  );

  return (
    <section
      aria-labelledby="skill-facts-heading"
      className={`flex flex-col gap-5 ${className}`}
    >
      <div>
        <h2
          className="scroll-mt-20 font-display text-2xl font-semibold tracking-tight text-foreground"
          id="skill-facts-heading"
        >
          Skill facts
        </h2>
        <p className="mt-2 max-w-[72ch] text-[15px] leading-7 wrap-anywhere text-foreground/80">
          {beforeCommand}
          {installCommand ? (
            <code className="rounded bg-foreground/6 px-1.5 py-0.5 font-mono text-[13px] text-foreground">
              {installCommand}
            </code>
          ) : null}
          {afterCommand}
        </p>
      </div>

      {ownTrigger && !triggerFolded ? <Trigger text={ownTrigger} /> : null}

      {body && checklist ? (
        <div className="overflow-hidden rounded-xl border border-line bg-card">
          <dl className="grid grid-cols-2 gap-px bg-line sm:grid-cols-4">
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
          <details className="group border-t border-line">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-4 py-3 text-sm font-semibold text-foreground transition-colors hover:text-brand focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand sm:px-5 [&::-webkit-details-marker]:hidden">
              <span>
                All facts and the documentation checklist, {checklist.passed} of{" "}
                {checklist.total} met
              </span>
              <ChevronDown
                aria-hidden="true"
                className="size-4 shrink-0 transition-transform group-open:rotate-180"
              />
            </summary>
            <div className="border-t border-line p-4 sm:p-5">
              {ownTrigger && triggerFolded ? (
                <div className="mb-5">
                  <Trigger text={ownTrigger} />
                </div>
              ) : null}
              <div className="grid items-start gap-x-10 gap-y-6 xl:grid-cols-2">
                <div>
                  {rows}
                  <p className="mt-3 text-xs leading-5 text-muted-foreground">
                    What the SKILL.md of {skillName} contains, counted from the
                    copy stored here
                    {storedOn ? (
                      <>
                        {" "}
                        on <Day value={storedOn} />
                      </>
                    ) : null}
                    .
                  </p>
                </div>
                <Checklist checklist={checklist} />
              </div>
            </div>
          </details>
        </div>
      ) : (
        <div className={CARD}>
          {ownTrigger && triggerFolded ? (
            <div className="mb-4">
              <Trigger text={ownTrigger} />
            </div>
          ) : null}
          {rows}
        </div>
      )}
    </section>
  );
}
