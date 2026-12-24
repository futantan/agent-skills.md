"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { skillChecklist, skillFacts } from "@/lib/skill-facts";
import {
  checkSkillMd,
  skillMdSource,
  type FormatResult,
  type FormatStatus,
} from "@/lib/skill-md-check";
import { metaDescription } from "@/lib/skill-seo";
import { parseFrontmatter } from "@/lib/skills-parser";
import { Check, Info, Minus, X } from "lucide-react";
import Link from "next/link";
import {
  useDeferredValue,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import { EXAMPLE, EXAMPLE_FOLDER, TEMPLATE, TEMPLATE_FOLDER } from "./samples";

const CARD = "rounded-xl border border-line bg-card p-4 sm:p-5";
const HEADING =
  "font-display text-xl font-semibold tracking-tight text-foreground";
const LABEL = "block text-sm font-semibold text-foreground";
const HINT = "text-[13px] leading-5 text-muted-foreground";
const LINK =
  "text-foreground/80 underline decoration-border underline-offset-4 transition-colors hover:text-brand hover:decoration-brand/50";

const STATUS_ORDER: FormatStatus[] = ["problem", "note", "pass"];
const STATUS_LABEL = { problem: "Problem", note: "Note", pass: "Pass" };

const count = (value: number, singular: string, plural = `${singular}s`) =>
  `${value.toLocaleString("en-US")} ${value === 1 ? singular : plural}`;

// What this directory would show for the file: it is read by the function
// that reads a submitted repository.
function readSkill(contents: string, folder: string) {
  const { name = "", description = "", metadata } = parseFrontmatter(contents);
  const input = {
    name,
    description,
    body: contents,
    bodyPath: folder ? `${folder}/SKILL.md` : null,
    repoLicense: null,
  };
  const facts = skillFacts(input);
  return {
    name,
    description,
    internal: metadata?.internal?.toLowerCase() === "true",
    body: facts.body,
    checklist: skillChecklist(input, facts),
  };
}

function Mark({ status }: { status: FormatStatus | "unmet" }) {
  const style = {
    pass: "bg-brand text-white",
    problem: "bg-destructive text-white",
    note: "text-brand",
    unmet: "border border-border text-muted-foreground",
  }[status];
  const Icon = { pass: Check, problem: X, note: Info, unmet: Minus }[status];
  return (
    <span
      aria-hidden="true"
      className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${style}`}
    >
      {/* The note's icon brings its own circle. */}
      <Icon
        className={status === "note" ? "h-5 w-5" : "h-3 w-3"}
        strokeWidth={status === "note" ? 2 : 3}
      />
    </span>
  );
}

function ResultRow({
  status,
  statusLabel,
  title,
  aside,
  children,
}: {
  status: FormatStatus | "unmet";
  statusLabel: string;
  title: string;
  aside?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <li className="flex gap-3 py-2.5">
      <Mark status={status} />
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-3">
          <p className="min-w-0 text-sm font-medium wrap-anywhere text-foreground">
            <span className="sr-only">{statusLabel}: </span>
            {title}
          </p>
          {aside}
        </div>
        {children}
      </div>
    </li>
  );
}

function FormatCard({
  results,
  onLine,
}: {
  results: FormatResult[];
  onLine: (line: number) => void;
}) {
  const sorted = STATUS_ORDER.flatMap((status) =>
    results.filter((result) => result.status === status)
  );
  const passed = results.filter(({ status }) => status === "pass").length;
  return (
    <section aria-labelledby="format" className={CARD}>
      <div className="flex items-baseline justify-between gap-3">
        <h2 className={`${HEADING} scroll-mt-20`} id="format">
          Format
        </h2>
        <p className="shrink-0 text-sm font-semibold text-foreground tabular-nums">
          {passed} of {results.length} passed
        </p>
      </div>
      <ul className="mt-2 divide-y divide-line">
        {sorted.map(({ status, title, detail, fix, line }, index) => (
          <ResultRow
            key={`${title}-${line}-${index}`}
            aside={
              line ? (
                <button
                  className={`${LINK} shrink-0 rounded-sm text-xs tabular-nums focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand`}
                  onClick={() => onLine(line)}
                  type="button"
                >
                  <span className="sr-only">Go to </span>
                  Line {line}
                </button>
              ) : null
            }
            status={status}
            statusLabel={STATUS_LABEL[status]}
            title={title}
          >
            {detail ? (
              <p className="mt-0.5 text-[13px] leading-5 wrap-anywhere text-muted-foreground">
                {detail}
              </p>
            ) : null}
            {fix ? (
              <p className="mt-0.5 text-[13px] leading-5 wrap-anywhere text-foreground">
                <span className="font-semibold">Fix: </span>
                {fix}
              </p>
            ) : null}
          </ResultRow>
        ))}
      </ul>
      <p className="mt-3 text-xs leading-5 text-muted-foreground">
        The rules are those of the{" "}
        <a
          className={LINK}
          href="https://agentskills.io/specification"
          rel="noopener noreferrer"
          target="_blank"
        >
          Agent Skills specification
        </a>
        . The notes on Claude Code come from{" "}
        <a
          className={LINK}
          href="https://code.claude.com/docs/en/skills#frontmatter-reference"
          rel="noopener noreferrer"
          target="_blank"
        >
          its list of frontmatter fields
        </a>
        , the notes on uploads from{" "}
        <a
          className={LINK}
          href="https://platform.claude.com/docs/en/agents-and-tools/agent-skills/overview#skill-structure"
          rel="noopener noreferrer"
          target="_blank"
        >
          Anthropic’s field requirements
        </a>
        .
      </p>
    </section>
  );
}

function ChecklistCard({
  checklist,
}: {
  checklist: ReturnType<typeof skillChecklist>;
}) {
  return (
    <section aria-labelledby="documentation-checklist" className={CARD}>
      <div className="flex items-baseline justify-between gap-3">
        <h2 className={HEADING} id="documentation-checklist">
          Documentation checklist
        </h2>
        {checklist ? (
          <p className="shrink-0 text-sm font-semibold text-foreground tabular-nums">
            {checklist.passed} of {checklist.total} met
          </p>
        ) : null}
      </div>
      {checklist ? (
        <ul className="mt-2 divide-y divide-line">
          {checklist.items.map(({ id, label, passed, reason }) => (
            <ResultRow
              key={id}
              status={passed ? "pass" : "unmet"}
              statusLabel={passed ? "Met" : "Not met"}
              title={label}
            >
              <p className="mt-0.5 text-[13px] leading-5 wrap-anywhere text-muted-foreground">
                {/* The shared reason also speaks of the repository, which is
                    not known here. */}
                {id === "license" && !passed
                  ? "No license field in the frontmatter. On a skill page, a license that GitHub detects for the repository counts too."
                  : reason}
              </p>
            </ResultRow>
          ))}
        </ul>
      ) : (
        <p className="mt-3 text-sm leading-6 text-muted-foreground">
          The checklist needs text below the frontmatter.
        </p>
      )}
      <p className="mt-3 text-xs leading-5 text-muted-foreground">
        The same checks as on every skill page here. They look at how a skill is
        documented. They do not run it and are not a security review.{" "}
        <Link className={LINK} href="/methodology#checklist">
          How each check is decided
        </Link>
      </p>
    </section>
  );
}

function ListingCard({ skill }: { skill: ReturnType<typeof readSkill> }) {
  const { name, description, internal, body } = skill;
  return (
    <section aria-labelledby="listing" className={CARD}>
      <h2 className={HEADING} id="listing">
        How it is listed
      </h2>
      {name && description && !internal ? (
        <>
          <p className="mt-3 font-display text-lg leading-6 font-semibold tracking-tight wrap-anywhere text-brand">
            {name}
          </p>
          <p className="mt-1 text-sm leading-6 wrap-anywhere text-foreground/80">
            {metaDescription(description)}
          </p>
          <p className="mt-2 text-[13px] text-muted-foreground tabular-nums">
            {body
              ? `${count(body.words, "word")} · ${body.readingMinutes} min read`
              : "No text below the frontmatter"}
          </p>
          <p className="mt-3 border-t border-line pt-3 text-xs leading-5 text-muted-foreground">
            The name and the description as this site offers them to search
            engines, which show about 160 characters. The skill page has the
            description in full.
          </p>
        </>
      ) : (
        <p className="mt-3 text-sm leading-6 text-muted-foreground">
          {internal
            ? "This directory does not list a skill marked metadata.internal: true."
            : "This directory lists a skill once its frontmatter has a name and a description."}
        </p>
      )}
    </section>
  );
}

type LoadState = { loading: boolean; message: string; failed: boolean };
const IDLE: LoadState = { loading: false, message: "", failed: false };

export function SkillMdValidator() {
  const [contents, setContents] = useState(EXAMPLE);
  const [folder, setFolder] = useState(EXAMPLE_FOLDER);
  const [link, setLink] = useState("");
  const [load, setLoad] = useState(IDLE);
  const editor = useRef<HTMLTextAreaElement>(null);

  // Typing stays smooth in a long file: the results follow when there is time.
  const checkedContents = useDeferredValue(contents);
  const checkedFolder = useDeferredValue(folder);
  const results = useMemo(
    () => checkSkillMd(checkedContents, checkedFolder),
    [checkedContents, checkedFolder]
  );
  const skill = useMemo(
    () => readSkill(checkedContents, checkedFolder.trim()),
    [checkedContents, checkedFolder]
  );

  const problems = results.filter(({ status }) => status === "problem").length;
  const notes = results.filter(({ status }) => status === "note").length;
  const { checklist } = skill;

  const replace = (nextContents: string, nextFolder: string) => {
    setContents(nextContents);
    setFolder(nextFolder);
    setLoad(IDLE);
  };

  const goToLine = (line: number) => {
    const element = editor.current;
    if (!element) {
      return;
    }
    const lines = contents.split("\n");
    const start =
      lines.slice(0, line - 1).join("\n").length + (line > 1 ? 1 : 0);
    // Browsers scroll to the cursor on focus, not when the selection moves.
    element.blur();
    element.setSelectionRange(start, start);
    element.focus();
    element.setSelectionRange(start, start + (lines[line - 1]?.length ?? 0));
  };

  const loadLink = async (event: FormEvent) => {
    event.preventDefault();
    const fail = (message: string) =>
      setLoad({ loading: false, message, failed: true });
    const source = skillMdSource(link);
    if (!source) {
      fail(
        "This is not a link to a SKILL.md on GitHub. It should look like github.com/owner/repo/blob/main/skills/name/SKILL.md."
      );
      return;
    }
    setLoad({ loading: true, message: "Loading the file…", failed: false });
    try {
      const response = await fetch(source.url, {
        credentials: "omit",
        referrerPolicy: "no-referrer",
      });
      if (response.status === 404) {
        fail(
          "GitHub has no public file at this address. The repository may be private, or the file may have moved. You can paste the text instead."
        );
      } else if (!response.ok) {
        fail(
          `GitHub answered with an error (${response.status}). Try again in a few minutes, or paste the text.`
        );
      } else {
        replace(await response.text(), source.folder);
        setLoad({ ...IDLE, message: "The file is loaded and checked." });
      }
    } catch {
      fail(
        "GitHub could not be reached. Check your connection, or paste the text."
      );
    }
  };

  return (
    <div className="grid items-start gap-5 lg:grid-cols-2 lg:grid-rows-[auto_1fr]">
      <section aria-label="Your file" className={`${CARD} min-w-0 space-y-4`}>
        <form className="space-y-1.5" onSubmit={loadLink}>
          <label className={LABEL} htmlFor="skill-link">
            Load from GitHub
          </label>
          <div className="flex gap-2">
            <Input
              aria-describedby="load-message"
              aria-invalid={load.failed}
              autoCapitalize="none"
              autoComplete="off"
              className="h-10 bg-background"
              id="skill-link"
              inputMode="url"
              onChange={(event) => setLink(event.target.value)}
              placeholder="https://github.com/owner/repo/blob/main/skills/name/SKILL.md"
              spellCheck={false}
              value={link}
            />
            <Button
              className="h-10 bg-brand px-4 font-semibold text-white hover:bg-brand/90"
              disabled={load.loading}
              type="submit"
            >
              Load
            </Button>
          </div>
          <p
            className={`text-[13px] leading-5 empty:hidden ${load.failed ? "text-destructive" : "text-muted-foreground"}`}
            id="load-message"
            role="status"
          >
            {load.message}
          </p>
        </form>

        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className={LABEL} htmlFor="skill-md">
              Or paste your SKILL.md
            </label>
            <div className="flex gap-2">
              <Button
                onClick={() => replace(TEMPLATE, TEMPLATE_FOLDER)}
                variant="outline"
              >
                Start from a template
              </Button>
              <Button onClick={() => replace("", "")} variant="outline">
                Clear
              </Button>
            </div>
          </div>
          {/* A browser's spell checker may send the text to its maker. */}
          <Textarea
            ref={editor}
            aria-describedby="skill-md-privacy"
            autoCapitalize="none"
            autoComplete="off"
            autoCorrect="off"
            className="field-sizing-fixed h-96 resize-y bg-background font-mono leading-6 [font-variant-ligatures:none] sm:h-[34rem] md:text-[13px]"
            id="skill-md"
            onChange={(event) => setContents(event.target.value)}
            readOnly={load.loading}
            spellCheck={false}
            value={contents}
          />
          <p
            aria-atomic="true"
            className="text-sm font-semibold text-foreground tabular-nums"
            role="status"
          >
            Format: {problems ? count(problems, "problem") : "no problems"}
            {notes ? `, ${count(notes, "note")}` : ""}.{" "}
            {checklist
              ? `Checklist: ${checklist.passed} of ${checklist.total} met.`
              : ""}
          </p>
          <p className={HINT} id="skill-md-privacy">
            The check runs in your browser. Your text is not uploaded or stored,
            and our visitor statistics do not include it. A GitHub link is
            opened by your browser directly.
          </p>
        </div>

        <div className="grid items-center gap-x-3 gap-y-1.5 sm:grid-cols-[auto_minmax(0,1fr)]">
          <label className={LABEL} htmlFor="skill-folder">
            Folder name
          </label>
          <Input
            aria-describedby="skill-folder-hint"
            autoCapitalize="none"
            autoComplete="off"
            className="h-9 bg-background font-mono"
            id="skill-folder"
            onChange={(event) => setFolder(event.target.value)}
            spellCheck={false}
            value={folder}
          />
          <p className={`${HINT} sm:col-span-2`} id="skill-folder-hint">
            Optional. The name in the file must be the name of its folder.
          </p>
        </div>
      </section>

      <div className="min-w-0 space-y-5 lg:col-start-2 lg:row-span-2 lg:row-start-1">
        <FormatCard onLine={goToLine} results={results} />
        <ChecklistCard checklist={checklist} />
      </div>

      <div className="min-w-0">
        <ListingCard skill={skill} />
      </div>
    </div>
  );
}
