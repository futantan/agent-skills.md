"use client";

import { copyToClipboardWithMeta } from "@/components/copy-button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useConfig } from "@/lib/use-config";
import { IconCheck, IconCopy } from "@tabler/icons-react";
import * as React from "react";

export function CodeBlockCommand({
  __npm__,
  __yarn__,
  __pnpm__,
  __bun__,
}: React.ComponentProps<"pre"> & {
  __npm__?: string;
  __yarn__?: string;
  __pnpm__?: string;
  __bun__?: string;
}) {
  const [config, setConfig] = useConfig();
  const [hasCopied, setHasCopied] = React.useState(false);

  React.useEffect(() => {
    if (hasCopied) {
      const timer = setTimeout(() => setHasCopied(false), 2000);
      return () => clearTimeout(timer);
    }
  }, [hasCopied]);

  const packageManager = config.packageManager || "npm";
  const tabs = React.useMemo(() => {
    return {
      npm: __npm__,
      pnpm: __pnpm__,
      yarn: __yarn__,
      bun: __bun__,
    };
  }, [__npm__, __pnpm__, __yarn__, __bun__]);

  const copyCommand = React.useCallback(() => {
    const command = tabs[packageManager];

    if (!command) {
      return;
    }

    copyToClipboardWithMeta(command);
    setHasCopied(true);
  }, [packageManager, tabs]);

  return (
    <div className="overflow-hidden rounded-xl bg-ink text-ink-foreground">
      <Tabs
        value={packageManager}
        className="gap-0"
        onValueChange={(value) => {
          setConfig({
            ...config,
            packageManager: value as "pnpm" | "npm" | "yarn" | "bun",
          });
        }}
      >
        <div className="flex items-center justify-between gap-2 border-b border-ink-line px-3 py-2">
          <TabsList className="rounded-none bg-transparent p-0">
            {Object.keys(tabs).map((key) => (
              <TabsTrigger
                key={key}
                value={key}
                className="h-7 px-2.5 font-mono text-[13px] text-ink-muted hover:text-ink-foreground focus-visible:ring-brand-bright group-data-[variant=default]/tabs-list:data-active:shadow-none data-active:bg-white/12 data-active:text-ink-foreground"
              >
                {key}
              </TabsTrigger>
            ))}
          </TabsList>
          <button
            className="inline-flex h-8 min-w-24 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-md bg-brand-bright px-3 text-sm font-semibold text-ink transition-opacity hover:opacity-85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-bright"
            onClick={copyCommand}
            type="button"
          >
            {hasCopied ? (
              <IconCheck aria-hidden="true" size={16} />
            ) : (
              <IconCopy aria-hidden="true" size={16} />
            )}
            <span aria-live="polite">{hasCopied ? "Copied" : "Copy"}</span>
          </button>
        </div>
        {Object.entries(tabs).map(([key, value]) => (
          <TabsContent key={key} value={key} className="px-4 py-4 sm:px-5">
            <pre className="flex gap-3 font-mono text-[15px] leading-6">
              <span
                aria-hidden="true"
                className="text-brand-bright select-none"
              >
                $
              </span>
              <code
                className="min-w-0 whitespace-pre-wrap wrap-anywhere"
                data-language="bash"
              >
                {value}
              </code>
            </pre>
          </TabsContent>
        ))}
      </Tabs>
    </div>
  );
}
