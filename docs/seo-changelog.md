# SEO change log

One line per change to titles, templates, robots, sitemaps or indexing, newest day first: what changed → what it should move → when to check. Add the line in the commit that makes the change.

Checks:

- `node scripts/gsc.mjs report`: impressions and clicks by page type, last 28 days.
- `node scripts/gsc.mjs sample 200`: coverage state by page type.
- Plausible: visitors with a source (`visit:source!=Direct / None`).

Several changes shipped on the same days, so compare page types with each other. A change to every page at once has no control group.

This repository is public: figures, the baseline included, stay in the maintainer's notes.

## 2026-12-24, second batch

- Skills that search readers reached and that were stored only under a name their repository had before are stored under its current name; the ones with the most clicks are indexable and the old addresses lead to them → visitors with a source and search clicks on those pages → 2027-01-20
- New collection `/collections/resume-job-search` (resumes, cover letters, LinkedIn profiles, interviews), the largest topic that Google suggests after "claude skills for" without a page here → impressions of type collection, and visitors who enter on it → 2027-01-20
- New collection `/collections/app-development` (iOS, Android, React Native, Flutter), a topic that Google suggests after "claude skills for" and no page covered → impressions of type collection, and visitors who enter on it → 2027-01-20
- Thirteen skills for résumés, cover letters, interviews and LinkedIn profiles are indexable, a topic search suggestions name often and the site covered thinly; pages without any reader in the largest repository made room → visitors with a source on those pages and on the topic's collection page → 2027-01-20
- An address that spells a skill's name another way than its id does (`telegram-bot-builder` for "Telegram Bot Builder") leads to that skill, no longer to its repository's page → visits that land on those skill pages → 2027-01-20
- Skill pages that readers reached before (search clicks, or visitors with a source) and that were not indexable, many of them without a stored SKILL.md, are stored and indexable (9327c2f, 703a477, 4e8c480, f634e31 and this commit's list); pages that only crawlers visited, and pages without any reader in repositories that keep many others, made room → visitors with a source and search clicks on the added pages against the pages that left → 2027-01-20
- The address of a removed skill leads to `/skill/{name}` when several repositories still publish a skill under that name, and to its repository's page only otherwise → visits that enter on a `/skill/{name}` page, their length → 2027-01-20
- The stylesheet travels inside every page's HTML instead of as a second request, so a phone shows text sooner; each page's HTML grows by about 50 KB compressed, since Next.js also puts a copy in its page data → first contentful paint in Lighthouse's phone run, visit length on phones → 2027-01-07
- Repository pages that list up to 12 skills show up to 400 characters of each description instead of 140, and every repository page says how many other repositories carry each skill; titles, h1 and addresses unchanged → repository pages crawled and indexed → 2027-01-20
- Lists of up to 10 pages link to every page from each page, longer ones to five around the current page, the first and the last; every `/skill/{name}` page is now at most three clicks from the home page instead of up to seven, and every author page in the sitemap at most four instead of up to eight → share of sampled name and author pages that Google has crawled → 2027-01-07, 2027-01-20
- The six skills at the foot of a skill page are the ones from other repositories that share the most telling words of its name and description, no longer a random draw for all but the few with tags; each card names its repository → pages per visit of visitors with a source who enter on a skill page, "Discovered" skill pages crawled → 2027-01-07, 2027-01-20
- `/api/v1/skills/{id}` gives a removed skill `removedUpstream` with the date of the check and `install: null` → assistants stop handing out a command that fails → 2027-01-20
- A skill removed from its repository says so on its page and in its Markdown version, with the stored copy and without the install command → fewer readers and assistants handed a command that fails; visits and copy events on those pages → 2027-01-20
- Relative links inside a SKILL.md lead to the file on GitHub instead of an address that does not exist here; about a quarter of the indexable skill pages had such links → 404s in Search Console, share of crawl requests that get a 404 → 2027-01-20
- Skill pages whose SKILL.md was removed upstream leave the indexable set, unless readers still open them, and living skills take their places; the selection skips rows marked `goneAt` → indexable pages whose file exists upstream, share of crawled pages that get indexed → 2027-01-20
- `/skills/new` lists skills from new repositories after a review → pages indexed of type new, visitors looking for new skills → 2027-01-07, 2027-01-20
- `/sitemap.xml` keeps the hubs, every skill name, repository and author page, and of the skill pages those readers have opened, the trending ones and those of new repositories; about 4,200 other skill pages leave it but stay indexable and stay in `/sitemap-all.xml`, which IndexNow reads → share of sampled URLs that Google has crawled or indexed → 2027-01-07, 2027-01-20
- `/skills/popular` links to the focused pages → "Discovered" skill pages become crawled → 2027-01-07, 2027-01-20
- `/best-claude-skills`, ranked by our own copy data → impressions for "best claude skills" → 2027-01-20
- Guides on the SKILL.md format and on SKILL.md against AGENTS.md → impressions for "skill.md format", "skill.md example", "skill.md vs agent.md" → 2027-01-20
- `/tools/skill-md-validator` with a template → impressions of type tool, visitors with a source → 2027-01-20
- Skill pages show our own facts before the copied SKILL.md, and `/skill/{name}` pages open with our own paragraph → "Crawled - currently not indexed" skill pages become indexed → 2027-01-20
- Author titles use "{name} skills" → impressions of type author → 2027-01-20
- `/agents` offers the `find-agent-skills` skill → visitors to `/agents` → 2027-01-07
- Home title, description and h1 frozen by `app/page.test.ts` until 2027-01-07 → nothing; it keeps the title test readable → 2027-01-07

## 2026-12-24, first batch

- Home title from "Agent Skills Directory: Find and Install Skills" to "Agent Skills and Claude Skills Directory", with a new description (f0c8c04) → home impressions for "claude skills", home clicks → 2027-01-07
- New page types: collections, guides, the State of Agent Skills report, `/about`, `/contact`, `/methodology` (2251195, 27bc3f8, ed0912c, b54bb7c, 5f269c2) → pages indexed and impressions of each type → 2027-01-20
- New page type `/skill/{name}` for names that 5 or more repositories publish, in the sitemap (79408a4, 137be83) → impressions of type skill name → 2027-01-20
- Author pages with 3 or more full skill pages indexable and in the sitemap, 258 of 4,405 (a5b8522) → pages indexed of type author → 2027-01-20
- `/authors`, `/tags` and `/categories` pages that lead to no indexable skill are noindex; listings put indexable skills first (5347487) → crawl reaches indexable skills sooner → 2027-01-07
- Skill pages show facts, a documentation checklist and the other repositories that publish the skill (5f269c2, 776c44d) → skill pages indexed → 2027-01-20
- New design for the home, skill and name pages, later for the hubs; titles and canonicals of the first three unchanged (788fc28, c55e998, 5b4ae15) → visit length → 2027-01-07
- Skill pages that visitors reach stay indexable: 222, then 561, 4 and 103 ids added (84de650, fa98c0e, a1849f6, 5968fb5) → visitors with a source on skill pages → 2027-01-07
- Generated and templated descriptions and twins in one repository left out of the selection (eba0c0c, 2c0e4d6) → quality of the indexable set → 2027-01-20
- Addresses of removed and renamed skills redirect to the repository or the current skill (6826c3c, b224483) → 404s in Search Console → 2027-01-20
- robots.txt disallows `_rsc` addresses (197595d) → Google's requests go to pages → 2027-01-07

## 2026-12-23

- Skill titles "{name} skill by {repo}" in place of the first heading; own title, description and social card for every page (186a78d) → impressions of type skill → 2027-01-20
- Home searches and `?page=` addresses noindex; each page of `/tags` and `/categories` its own canonical, a bad page number 404 (84e9726) → fewer duplicates of the home page → 2027-01-07
- New page type `/repos/{owner}/{repo}` with breadcrumbs, indexable from 2 indexable skills (fe8a70e) → impressions of type repository → 2027-01-20
- Sitemap gains repository pages, `/repos` and `/categories` (b0f9454) → repository pages discovered → 2027-01-07
- JSON-LD on skill pages, the skills hub and the home page (bab61b1) → rich results → 2027-01-20
- Markdown version of every skill page, JSON API, `llms.txt` and `/agents` (20bcc06, 20a9136, e2667f2) → visitors from chatgpt.com → 2027-01-07
- robots.txt names the AI crawlers and opens `/api/v1/skills` (71077a8) → visitors from chatgpt.com → 2027-01-07
- `pnpm indexnow` submits the sitemap to Bing and others (06ce259) → visitors from Bing → 2027-01-07
- A renamed repository's pages redirect to its current name (5ebcb52, 7eac09a) → fewer duplicates → 2027-01-20
