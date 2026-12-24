import { IntentLink } from "@/components/intent-link";
import {
  fetchNewSkillsThisWeek,
  NEW_REPOS_DAYS,
  NEW_REPOS_PATH,
} from "@/lib/new-repos";
import { skillPath } from "@/lib/skill-seo";
import Link from "next/link";

const SKILLS_SHOWN = 6;

// The home page's block of skills listed in the last seven days, one from each
// repository. Without any it is left out.
export async function NewSkillsSection() {
  const repos = await fetchNewSkillsThisWeek(SKILLS_SHOWN);
  if (repos.length === 0) {
    return null;
  }

  return (
    <section aria-labelledby="new-this-week" className="mt-16">
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <h2
          className="font-display text-2xl font-semibold tracking-tight text-foreground"
          id="new-this-week"
        >
          New this week
        </h2>
        <Link
          className="text-sm font-semibold text-foreground hover:text-brand"
          href={NEW_REPOS_PATH}
        >
          All new skills <span className="text-brand">→</span>
        </Link>
      </div>
      <ul className="grid gap-x-10 border-b border-line sm:grid-cols-2 lg:grid-cols-3">
        {repos.map(({ id, avatarUrl, lead, starsPerDay }) => (
          <li key={id} className="min-w-0 border-t border-line">
            <IntentLink
              className="group flex items-start gap-3 py-3.5 focus-visible:outline-2 focus-visible:outline-brand"
              href={skillPath(lead.id)}
            >
              {avatarUrl ? (
                <img
                  alt=""
                  className="mt-0.5 size-8 shrink-0 rounded-full border border-line object-cover"
                  height={32}
                  loading="lazy"
                  src={avatarUrl}
                  width={32}
                />
              ) : null}
              <span className="min-w-0 flex-1">
                <span className="flex items-baseline justify-between gap-3">
                  <span className="truncate font-display text-lg leading-6 font-semibold tracking-tight text-foreground group-hover:text-brand">
                    {lead.name}
                  </span>
                  <span className="shrink-0 text-[13px] text-muted-foreground tabular-nums">
                    ★ {starsPerDay.toLocaleString("en-US")} a day
                  </span>
                </span>
                <span className="block truncate text-[13px] text-muted-foreground">
                  {id}
                </span>
                <span className="mt-1 line-clamp-2 text-sm leading-5 wrap-break-word text-foreground/75">
                  {lead.description}
                </span>
              </span>
            </IntentLink>
          </li>
        ))}
      </ul>
      <p className="mt-4 text-sm text-muted-foreground">
        Listed here in the last seven days, from GitHub repositories created in
        the last {NEW_REPOS_DAYS} days.
      </p>
    </section>
  );
}
