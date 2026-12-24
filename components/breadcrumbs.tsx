import { IntentLink } from "@/components/intent-link";
import { JsonLd } from "@/components/json-ld";
import { breadcrumbJsonLd } from "@/lib/structured-data";

type Crumb = { name: string; path: string };

// The last item is the current page. The same trail feeds the JSON-LD.
export function Breadcrumbs({ items }: { items: Crumb[] }) {
  return (
    <nav aria-label="Breadcrumb" className="mb-4 sm:mb-6">
      <JsonLd data={breadcrumbJsonLd(items)} />
      <ol className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-muted-foreground">
        {items.map((item, index) => (
          <li key={item.path} className="flex min-w-0 items-center gap-2">
            {index > 0 ? (
              <span aria-hidden="true" className="text-muted-foreground/60">
                /
              </span>
            ) : null}
            {index === items.length - 1 ? (
              <span aria-current="page" className="truncate text-foreground">
                {item.name}
              </span>
            ) : (
              <IntentLink
                className="truncate underline-offset-4 transition-colors hover:text-brand hover:underline"
                href={item.path}
              >
                {item.name}
              </IntentLink>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}
