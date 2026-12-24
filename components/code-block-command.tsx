"use client";

import { CopyTextButton } from "@/components/copy-button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useConfig } from "@/lib/use-config";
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

  const packageManager = config.packageManager || "npm";
  const tabs = React.useMemo(() => {
    return {
      npm: __npm__,
      pnpm: __pnpm__,
      yarn: __yarn__,
      bun: __bun__,
    };
  }, [__npm__, __pnpm__, __yarn__, __bun__]);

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
          <CopyTextButton
            kind="Install command"
            value={tabs[packageManager] ?? ""}
          />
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
