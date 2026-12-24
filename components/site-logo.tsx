import { IntentLink } from "@/components/intent-link";
import { Workflow } from "lucide-react";

export function SiteLogo() {
  return (
    <IntentLink className="group inline-flex items-center gap-3" href="/">
      <span className="bg-black rounded-full size-7 flex items-center justify-center">
        <Workflow className="relative h-4 w-4 text-white" />
      </span>

      <span className="flex flex-col leading-none">
        <span className="text-base font-semibold tracking-tight text-foreground">
          Agent-Skills.md
        </span>
      </span>
    </IntentLink>
  );
}
