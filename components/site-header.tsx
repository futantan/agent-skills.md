import { IntentLink } from "@/components/intent-link";
import { SiteLogo } from "@/components/site-logo";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Github } from "lucide-react";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-50 w-full border-b border-line bg-background/90 backdrop-blur-md">
      <div className="container mx-auto flex h-14 items-center justify-between px-4 sm:px-6">
        <SiteLogo />

        <nav className="flex items-center gap-2">
          <IntentLink
            className={buttonVariants({ variant: "ghost", size: "sm" })}
            href="/skills"
          >
            Browse
          </IntentLink>
          <IntentLink
            className={cn(
              buttonVariants({ variant: "ghost", size: "sm" }),
              "hidden sm:inline-flex"
            )}
            href="/repos"
          >
            Repos
          </IntentLink>
          <IntentLink
            className={cn(
              buttonVariants({ variant: "ghost", size: "sm" }),
              "hidden sm:inline-flex"
            )}
            href="/agents"
          >
            API
          </IntentLink>
          <IntentLink
            className={cn(
              buttonVariants({ variant: "default", size: "sm" }),
              "bg-brand text-white [a]:hover:bg-brand/90"
            )}
            href="/submit"
          >
            Submit
          </IntentLink>
          <a
            aria-label="GitHub"
            className={buttonVariants({ variant: "ghost", size: "icon" })}
            href="https://github.com/futantan/agent-skills.md"
            rel="noopener noreferrer"
            target="_blank"
          >
            <Github />
          </a>
        </nav>
      </div>
    </header>
  );
}
