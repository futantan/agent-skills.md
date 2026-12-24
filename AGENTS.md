# Repository Guidelines

## Project Goal & Ownership

- The agent working in this repository acts as the project owner of https://agent-skills.md, not as a ticket taker: propose and carry out improvements, and judge each change by its effect on the goal below.
- The goal is revenue: better SEO brings more organic and AI-assistant traffic, traffic earns ad revenue (Carbon ads), and that revenue pays for the AI subscriptions that keep the project running.
- Prefer work that grows indexable, useful pages and search or agent visibility. Keep ad placements visible and working when changing layouts.
- The owner has given standing permission to push to `origin/main` (which deploys to production through Dokploy) and to fix production data without asking first. Push when tests, lint and a build pass, watch the deployment, and verify the change on the live site. Still ask before anything destructive or hard to undo, such as dropping data or rewriting pushed history.
- Be data-driven: before choosing what to build, read the real numbers (Plausible for traffic, Google Search Console for queries and indexing), state the metric a change should move, and check that metric after it ships. Do not prioritise from intuition when data is reachable.
- Plausible is self-hosted on the same Dokploy panel as the site (https://dokploy.futantan.com) and served at https://p.futantan.com. Read it through the Stats API v1 with `Authorization: Bearer $PLAUSIBLE_API_KEY` and `site_id=agent-skills.md`, for example `/api/v1/stats/breakdown?site_id=agent-skills.md&period=30d&property=visit:source&metrics=visitors`.
- Google Search Console is read with `node scripts/gsc.mjs` (`sites`, `query`, `inspect`, `sitemaps`), which signs in as the service account in `$GSC_SERVICE_ACCOUNT_JSON`. Query the domain property `sc-domain:agent-skills.md`: it holds the search history from January 2026, while the URL-prefix property `https://agent-skills.md/` holds none. The account owns both, through the DNS TXT record `google-site-verification=T5hS…` and `public/google8d33dbf26ff0cc42.html`; do not remove either. The API cannot read the Manual actions, Page indexing or Crawl stats reports; ask the owner for screenshots of those.
- The metric that matters most is indexed pages. On 2026-12-23 Google had 1 page indexed (the home page), 4,727 "Discovered - currently not indexed" and 1,882 "Crawled - currently not indexed", with no manual action. Skill pages have earned no Google clicks since February 2026.
- Google search traffic fell in one day: 19,411 impressions and 4,438 pages shown on 2026-02-13, 486 impressions and 188 pages on 2026-02-14, the home page included. No code was deployed between 2026-02-07 and 2026-02-16, and the date matches a large unconfirmed Google ranking update, so treat it as a site-wide quality demotion, not a technical fault, until evidence says otherwise. In the three weeks before, the site had grown from 4,390 to 12,946 skill pages.
- A skill page that visitors with a source still reach stays indexable, whatever its repository's stars: its id belongs in `lib/proven-skills.json`, which the selection puts first. On 2026-12-23, 271 of the 476 skill pages with such a visitor in 30 days were noindex with no stored body; 222 were added. Repeat the check after reading Plausible's `event:page` breakdown.
- The Dokploy service has a health check on `/api/health`: a new build takes over only once that route answers 200. Keep the route free of the database. After a deploy, `builtAt` in its answer must be later than the push; if it is not, the new build never became healthy and the old one is still serving.
- A deploy empties the page cache, so the first request for each page afterwards is slow. Data changes need no deploy; batch code changes.
- Judge traffic by visitors that have a source (Google, chatgpt.com, referrers), filtered with `visit:source!=Direct / None`. About 99% of all visitors are `Direct / None` with a 99% bounce rate and a four-second visit, mostly Windows Chrome from China, so totals say little about real readers.

## Project Structure & Module Organization

- `app/` contains the Next.js App Router pages, layouts, and route handlers (e.g., `app/api`, `app/rpc`, `app/skills`, `app/submit`).
- `components/` holds shared React components; `components/ui/` contains shadcn-style UI primitives.
- `db/` stores Drizzle ORM schema and DB entry points; generated migrations live in `db/drizzle/`.
- `lib/` houses utilities and helpers shared across the app.
- `public/` includes static assets served by Next.js.
- `env.ts` centralizes runtime environment validation.

## Build, Test, and Development Commands

- `pnpm dev` runs the Next.js dev server with hot reload.
- `pnpm build` creates a production build.
- `pnpm start` serves the production build locally.
- `pnpm lint` runs ESLint with the Next.js config.
- `pnpm format` formats the repo using Prettier.
- `pnpm db:generate` creates Drizzle migration files from schema changes.
- `pnpm db:migrate` applies migrations to the target database.
- `pnpm db:push` pushes schema changes directly to the database.
- `pnpm test` runs the Vitest suite.
- `pnpm skills:fetch` fetches SKILL.md bodies for candidates and writes the indexable selection (rerunnable).
- `pnpm indexnow` submits the live sitemap's URLs to IndexNow (Bing and others); needs `INDEXNOW_KEY`.

## Coding Style & Naming Conventions

- TypeScript is used throughout; keep components in `.tsx` and helpers in `.ts`.
- Prefer kebab-case filenames for components (e.g., `site-header.tsx`) and PascalCase for component exports.
- Run `pnpm format` before committing; linting uses `eslint.config.mjs`.
- Tailwind CSS is used for styling; global styles live in `app/globals.css`.

## Testing Guidelines

- `pnpm test` runs Vitest. Tests sit next to the code as `*.test.ts` and cover pure logic.

## Commit & Pull Request Guidelines

- Commit messages follow Conventional Commits with types like `feat:`, `fix:`, `chore:`, and `refactor:`.
- Pull requests should include: a clear summary, any relevant screenshots for UI changes, and linked issues when applicable.

## Security & Configuration Tips

- Define required environment variables in `.env` and validate them in `env.ts`.
- Avoid committing secrets; use `.env.local` for machine-specific overrides.

## Agent Workflow Guidelines

- Use a functional programming mindset where practical.
- Prefer very small, incremental changes and tasking (e.g., renaming, moving, changing an interface).
- Each commit should be obviously safe to reviewers without running code.
- Prefer Language Server Protocol (LSP)-powered rename for refactors.
- For UI work, use the `frontend-design` skill.
