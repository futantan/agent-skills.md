# SEO change log

One line per change to titles, templates, robots, sitemaps or indexing, newest day first: what changed → what it should move → when to check. Add the line in the commit that makes the change.

Checks:

- `node scripts/gsc.mjs report`: impressions and clicks by page type, last 28 days.
- `node scripts/gsc.mjs sample 200`: coverage state by page type.
- Plausible: visitors with a source (`visit:source!=Direct / None`).

Several changes shipped on the same days, so compare page types with each other. A change to every page at once has no control group.

This repository is public: figures, the baseline included, stay in the maintainer's notes.

## 2026-12-24, second batch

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

- Home title from "Agent Skills Directory: Find and Install Skills" to "Agent Skills and Claude Skills Directory", with a new description (1ea8d9c) → home impressions for "claude skills", home clicks → 2027-01-07
- New page types: collections, guides, the State of Agent Skills report, `/about`, `/contact`, `/methodology` (26a24e9, 90e0182, 3090a0f, 6c49ddb, f8696ab) → pages indexed and impressions of each type → 2027-01-20
- New page type `/skill/{name}` for names that 5 or more repositories publish, in the sitemap (5668c89, 5596fa5) → impressions of type skill name → 2027-01-20
- Author pages with 3 or more full skill pages indexable and in the sitemap, 258 of 4,405 (7b30735) → pages indexed of type author → 2027-01-20
- `/authors`, `/tags` and `/categories` pages that lead to no indexable skill are noindex; listings put indexable skills first (61fb554) → crawl reaches indexable skills sooner → 2027-01-07
- Skill pages show facts, a documentation checklist and the other repositories that publish the skill (f8696ab, fb93edf) → skill pages indexed → 2027-01-20
- New design for the home, skill and name pages, later for the hubs; titles and canonicals of the first three unchanged (c39cf7b, 7db4f91, 5ec8682) → visit length → 2027-01-07
- Skill pages that visitors reach stay indexable: 222, then 561, 4 and 103 ids added (ab67ac7, 13ee7f7, 5bb3e3e, cca39fa) → visitors with a source on skill pages → 2027-01-07
- Generated and templated descriptions and twins in one repository left out of the selection (2927980, f00b876) → quality of the indexable set → 2027-01-20
- Addresses of removed and renamed skills redirect to the repository or the current skill (f776fc5, 808ef21) → 404s in Search Console → 2027-01-20
- robots.txt disallows `_rsc` addresses (c648f50) → Google's requests go to pages → 2027-01-07

## 2026-12-23

- Skill titles "{name} skill by {repo}" in place of the first heading; own title, description and social card for every page (186a78d) → impressions of type skill → 2027-01-20
- Home searches and `?page=` addresses noindex; each page of `/tags` and `/categories` its own canonical, a bad page number 404 (84e9726) → fewer duplicates of the home page → 2027-01-07
- New page type `/repos/{owner}/{repo}` with breadcrumbs, indexable from 2 indexable skills (fe8a70e) → impressions of type repository → 2027-01-20
- Sitemap gains repository pages, `/repos` and `/categories` (b0f9454) → repository pages discovered → 2027-01-07
- JSON-LD on skill pages, the skills hub and the home page (bab61b1) → rich results → 2027-01-20
- Markdown version of every skill page, JSON API, `llms.txt` and `/agents` (20bcc06, 20a9136, e2667f2) → visitors from chatgpt.com → 2027-01-07
- robots.txt names the AI crawlers and opens `/api/v1/skills` (71077a8) → visitors from chatgpt.com → 2027-01-07
- `pnpm indexnow` submits the sitemap to Bing and others (06ce259) → visitors from Bing → 2027-01-07
- A renamed repository's pages redirect to its current name (2d31001, 687011a) → fewer duplicates → 2027-01-20
