"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { client } from "@/lib/api/orpc";
import { AlertTriangle, CheckCircle2, Github, Loader2 } from "lucide-react";
import { useMemo, useState } from "react";

type SubmitStatus = "idle" | "loading" | "success" | "error";

type SubmitResult = {
  repoId: string;
  skillsAdded: number;
  alreadyExists?: boolean;
};

export function SubmitForm() {
  const [repoUrl, setRepoUrl] = useState("");
  const [status, setStatus] = useState<SubmitStatus>("idle");
  const [message, setMessage] = useState<string | null>(null);
  const [result, setResult] = useState<SubmitResult | null>(null);

  const helperText = useMemo(() => {
    if (status === "success" && result) {
      return result.alreadyExists
        ? `Updated ${result.skillsAdded} skills from ${result.repoId}.`
        : `Parsed ${result.skillsAdded} skills from ${result.repoId}.`;
    }
    return "Example: https://github.com/owner/repo/tree/main/skills (repo root defaults to skills/).";
  }, [result, status]);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!repoUrl.trim()) {
      setStatus("error");
      setMessage("Please enter a GitHub skills folder URL.");
      return;
    }

    setStatus("loading");
    setMessage(null);
    setResult(null);

    try {
      const payload = (await client.repos.submit({
        url: repoUrl,
      })) as SubmitResult;
      setResult(payload);
      setStatus("success");
      setMessage(null);
    } catch (error) {
      const fallback =
        error instanceof Error ? error.message : "Unable to submit repo.";
      setStatus("error");
      setMessage(fallback);
    }
  };

  return (
    <div className="space-y-5 rounded-xl border border-line bg-card p-5 sm:p-7">
      <form className="space-y-4" onSubmit={handleSubmit}>
        <div className="space-y-2">
          <label
            className="block font-display text-lg font-semibold tracking-tight text-foreground"
            htmlFor="repo-url"
          >
            Skills folder URL
          </label>
          <div className="relative">
            <Github className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              className="h-12 bg-background pl-9"
              disabled={status === "loading"}
              id="repo-url"
              name="repo-url"
              onChange={(event) => setRepoUrl(event.target.value)}
              placeholder="https://github.com/owner/repo/tree/main/skills"
              value={repoUrl}
            />
          </div>
          <p className="text-[13px] leading-5 wrap-anywhere text-muted-foreground">
            {helperText}
          </p>
        </div>

        <Button
          className="h-12 w-full bg-brand text-base font-semibold text-white hover:bg-brand/90"
          disabled={status === "loading"}
          type="submit"
        >
          {status === "loading" ? (
            <>
              <Loader2 className="size-4 animate-spin" />
              Submitting...
            </>
          ) : (
            "Submit repository"
          )}
        </Button>
      </form>

      {status === "error" && message ? (
        <div className="flex items-start gap-3 rounded-xl border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{message}</span>
        </div>
      ) : null}

      {status === "success" && result ? (
        <div className="flex items-start gap-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm text-emerald-900 dark:text-emerald-100">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            <p className="font-medium">
              {result.alreadyExists ? "Repo updated." : "Repo captured."}
            </p>
            <p className="text-sm text-emerald-900/80 dark:text-emerald-100/80">
              {result.alreadyExists
                ? `${result.repoId} refreshed with ${result.skillsAdded} skills.`
                : `${result.repoId} added with ${result.skillsAdded} skills.`}
            </p>
          </div>
        </div>
      ) : null}
    </div>
  );
}
