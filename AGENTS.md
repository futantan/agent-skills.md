# Repository Guidelines

## Project Goal

- https://agent-skills.md is a directory of agent skills published on GitHub. Judge a change by whether it makes pages more useful to readers, search engines and AI assistants. Carbon ads fund the site: keep the ad slot visible and working when a layout changes.
- This repository is public. Credentials, internal hosts and panel addresses, application ids, and traffic, revenue or Search Console figures stay out of files, commit messages, code comments and pages. A commit message says what changed and why in terms a reader of the code can check.
- Deployment and analytics notes for maintainers live outside the repository: @~/.config/agent-skills.md/operations.md on the maintainer's machine. Without that file, ask the maintainer before pushing to `main`, which deploys to production.
- State the metric a change should move before building it, and check that metric after it ships.
- Google Search Console is read with `node scripts/gsc.mjs` (`sites`, `query`, `inspect`, `sitemaps`), which signs in as the service account in `$GSC_SERVICE_ACCOUNT_JSON`. `public/google8d33dbf26ff0cc42.html` verifies the site there; do not remove it.
- A skill page that readers still reach stays indexable, whatever its repository's stars: its id belongs in `lib/proven-skills.json`, which the selection puts first. The list also holds a vendor's own skills that people search for while the repository sits under the 1,000-star floor.
- The deployment has a health check on `/api/health`: a new build takes over only once that route answers 200. Keep the route free of the database. After a deploy, `builtAt` in its answer must be later than the push; if it is not, the new build never became healthy and the old one is still serving.
- A deploy empties the page cache, so the first request for each page afterwards is slow. Data changes need no deploy; batch code changes. After each deploy, once `builtAt` shows the new build, run `pnpm warm`.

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
- `pnpm lint` runs Oxlint with the rules of the Next.js ESLint config, listed in `.oxlintrc.json`.
- `pnpm format` formats the repo with Oxfmt (`.oxfmtrc.json`).
- `pnpm db:generate` creates Drizzle migration files from schema changes.
- `pnpm db:migrate` applies migrations to the target database.
- `pnpm db:push` pushes schema changes directly to the database.
- `pnpm test` runs the Vitest suite.
- `pnpm skills:fetch` fetches SKILL.md bodies for candidates and writes the indexable selection (rerunnable).
- `pnpm radar` lists skill repositories created on GitHub in the last 30 days, with warnings; it writes nothing. After reading a repository's README and a SKILL.md, `pnpm radar --add owner/repo ... --dry-run` shows what adding it changes, and the same without `--dry-run` lists it on `/skills/new`. Each page it adds takes the place of a low-ranked page without readers, so the number of indexable pages stays the same.
- `pnpm indexnow` submits every URL of the live `/sitemap-all.xml` (all indexable pages) to IndexNow (Bing and others); needs `INDEXNOW_KEY`.
- `/sitemap.xml` is for Google and stays short, so that the few pages a crawler fetches in a day are the useful ones: hubs, name, repository and author pages, and only the skill pages that readers have used, that belong to trending repositories (both listed in `lib/sitemap-skills.json`) or whose repository is under 60 days old. The other skill pages stay indexable and linked.
- `pnpm warm` requests the live site's hub pages and one page of each kind, to fill the cache after a deploy.

## Coding Style & Naming Conventions

- TypeScript is used throughout; keep components in `.tsx` and helpers in `.ts`.
- Prefer kebab-case filenames for components (e.g., `site-header.tsx`) and PascalCase for component exports.
- Run `pnpm format` before committing.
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
- After an edit, run `pnpm lint`, `pnpm test` and `pnpm exec tsc --noEmit`. Each takes a few seconds and exits non-zero on a failure. All three pass before the work is finished.
