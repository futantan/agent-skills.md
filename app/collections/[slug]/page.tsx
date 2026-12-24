import { IntentLink } from "@/components/intent-link";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { CarbonAdSlot } from "@/components/carbon-ad";
import { CodeBlockCommand } from "@/components/code-block-command";
import { JsonLd } from "@/components/json-ld";
import { PageTitle } from "@/components/page-intro";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { fetchCollection, fetchCollections } from "@/lib/collection-queries";
import {
  COLLECTION_MIN_SKILLS,
  COLLECTION_REPOSITORY_LIMIT,
  collectionPath,
  COLLECTIONS_PATH,
  findCollection,
  oneLine,
} from "@/lib/collections";
import { NOINDEX, pageMetadata } from "@/lib/page-metadata";
import {
  buildInstallCommands,
  isRealLicense,
  repoPath,
  skillPath,
} from "@/lib/skill-seo";
import { collectionJsonLd } from "@/lib/structured-data";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

// The table reads the database, which the production build cannot reach.
export const dynamic = "force-dynamic";

type CollectionPageProps = {
  params: Promise<{ slug: string }>;
};

const number = (value: number) => value.toLocaleString("en-US");

const TEXT_LINK =
  "font-semibold text-foreground underline decoration-brand/50 underline-offset-4 transition hover:text-brand";

const SECTION_HEADING =
  "font-display text-2xl font-semibold tracking-tight text-foreground";

// Below md each row is a card and the cells carry their own labels.
const CELL = "block md:table-cell md:px-4 md:py-3.5 md:align-top";
const STAT_CELL = `${CELL} max-md:mt-2.5 max-md:mr-4 max-md:inline-block max-md:text-xs md:text-right md:whitespace-nowrap md:tabular-nums`;
const HEAD_CELL =
  "px-4 py-3 text-left text-[13px] font-medium text-muted-foreground";
const MOBILE_LABEL = "text-muted-foreground md:hidden";

export async function generateMetadata({
  params,
}: CollectionPageProps): Promise<Metadata> {
  const collection = findCollection((await params).slug);
  if (!collection) {
    return { title: "Collection not found", robots: NOINDEX };
  }
  const path = collectionPath(collection.slug);
  return {
    ...pageMetadata({
      title: collection.title,
      description: collection.description,
      path,
    }),
    alternates: { canonical: path },
  };
}

export default async function CollectionPage({ params }: CollectionPageProps) {
  const page = await fetchCollection((await params).slug);
  if (!page || page.skills.length < COLLECTION_MIN_SKILLS) {
    notFound();
  }

  const { collection, skills, totalMatches, moreRepositories } = page;
  const path = collectionPath(collection.slug);
  const others = (await fetchCollections()).filter(
    (other) =>
      other.collection.slug !== collection.slug &&
      other.skills.length >= COLLECTION_MIN_SKILLS
  );
  const [first] = skills;
  const installCommands = buildInstallCommands(first.repoId, first.name);

  return (
    <div className="min-h-screen bg-background flex flex-col">
      <SiteHeader />

      <main className="mx-auto container flex-1 px-4 py-6 sm:px-6 sm:py-8">
        <Breadcrumbs
          items={[
            { name: "collections", path: COLLECTIONS_PATH },
            { name: collection.name.toLowerCase(), path },
          ]}
        />
        <JsonLd
          data={collectionJsonLd({
            name: collection.heading,
            description: collection.description,
            path,
            items: skills.map(({ id, name }) => ({
              name,
              path: skillPath(id),
            })),
          })}
        />

        <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_23.5rem]">
          <div className="min-w-0">
            <PageTitle>{collection.heading}</PageTitle>
            <p className="mt-4 text-sm text-muted-foreground sm:text-[15px]">
              Agent skills collection · {skills.length} compared
            </p>
            <p className="mt-5 max-w-[68ch] text-base leading-7 text-foreground/80 sm:text-[17px]">
              {collection.intro}
            </p>
          </div>
          <CarbonAdSlot className="max-sm:-mx-4 max-sm:w-auto" />
        </div>

        <section aria-labelledby="comparison" className="pt-12">
          <h2 className={SECTION_HEADING} id="comparison">
            {skills.length} {collection.name.toLowerCase()} skills compared
          </h2>
          <p className="mt-2 max-w-3xl text-sm leading-6 text-muted-foreground">
            Ranked by the GitHub stars of the repository a skill lives in, then
            by how many other repositories carry a copy of it. A skill name is
            listed once, from its most starred repository, and one repository
            gets at most {COLLECTION_REPOSITORY_LIMIT} rows.
          </p>

          <table className="mt-6 block w-full text-sm md:table md:overflow-hidden md:rounded-xl md:border md:border-line md:bg-card">
            <thead className="hidden border-b border-line md:table-header-group">
              <tr>
                <th className={`${HEAD_CELL} w-12`} scope="col">
                  #
                </th>
                <th className={HEAD_CELL} scope="col">
                  Skill and what it does
                </th>
                <th className={HEAD_CELL} scope="col">
                  Repository
                </th>
                <th className={`${HEAD_CELL} text-right`} scope="col">
                  Stars
                </th>
                <th className={`${HEAD_CELL} text-right`} scope="col">
                  SKILL.md
                </th>
                <th className={`${HEAD_CELL} text-right`} scope="col">
                  License
                </th>
                <th className={`${HEAD_CELL} text-right`} scope="col">
                  Copies
                </th>
              </tr>
            </thead>
            <tbody className="block space-y-3 md:table-row-group md:space-y-0 md:divide-y md:divide-line">
              {skills.map((skill, index) => (
                <tr
                  key={skill.id}
                  className="relative block rounded-xl border border-line bg-card py-4 pr-4 pl-12 transition-colors md:table-row md:rounded-none md:border-0 md:bg-transparent md:p-0 md:hover:bg-foreground/3"
                >
                  <td
                    className={`${CELL} font-mono text-xs text-muted-foreground max-md:absolute max-md:top-[1.15rem] max-md:left-4 md:pt-4`}
                  >
                    {index + 1}
                  </td>
                  <th
                    className={`${CELL} text-left font-normal md:max-w-md`}
                    scope="row"
                  >
                    <IntentLink
                      className="font-semibold wrap-break-word text-foreground transition-colors hover:text-brand"
                      href={skillPath(skill.id)}
                    >
                      {skill.name}
                    </IntentLink>
                    {oneLine(skill.description) ? (
                      <span className="mt-1 block leading-6 text-muted-foreground">
                        {oneLine(skill.description)}
                      </span>
                    ) : null}
                  </th>
                  <td className={`${CELL} max-md:mt-2`}>
                    <IntentLink
                      className="text-[13px] break-all text-muted-foreground underline-offset-4 transition-colors hover:text-brand hover:underline"
                      href={repoPath(skill.repoId)}
                    >
                      {skill.repoId}
                    </IntentLink>
                  </td>
                  <td className={STAT_CELL}>
                    <span aria-hidden="true" className={MOBILE_LABEL}>
                      ★{" "}
                    </span>
                    {number(skill.stars)}
                  </td>
                  <td className={STAT_CELL}>
                    {number(skill.words)}
                    <span className="text-muted-foreground"> words</span>
                  </td>
                  <td className={STAT_CELL}>
                    {isRealLicense(skill.license) ? (
                      skill.license
                    ) : (
                      <span className="text-muted-foreground">
                        <span className="max-md:hidden">Not stated</span>
                        <span className="md:hidden">No license</span>
                      </span>
                    )}
                  </td>
                  <td className={STAT_CELL}>
                    {number(skill.copies)}
                    <span className={MOBILE_LABEL}>
                      {skill.copies === 1 ? " copy" : " copies"}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <p className="mt-4 max-w-3xl text-xs leading-5 text-muted-foreground">
            Stars count for the whole repository, not for one skill. SKILL.md
            size is the word count of the file we store. Copies are other
            repositories in the directory that carry the same skill.
            {totalMatches > skills.length
              ? ` The directory holds ${number(totalMatches)} skills on this topic; the table shows ${skills.length}.`
              : ""}
          </p>
        </section>

        {moreRepositories.length > 0 ? (
          <section aria-labelledby="more-repositories" className="pt-14">
            <h2 className={SECTION_HEADING} id="more-repositories">
              More {collection.name.toLowerCase()} skills by repository
            </h2>
            <ul className="mt-4 flex flex-wrap gap-2">
              {moreRepositories.map(({ repoId, count }) => (
                <li key={repoId}>
                  <IntentLink
                    className="inline-flex items-center gap-2 rounded-lg border border-line bg-card px-3 py-1.5 text-sm font-medium break-all text-foreground transition hover:border-brand hover:text-brand"
                    href={repoPath(repoId)}
                  >
                    {repoId}
                    <span className="text-muted-foreground">
                      +{number(count)}
                    </span>
                  </IntentLink>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        <section aria-labelledby="install" className="pt-14">
          <h2 className={SECTION_HEADING} id="install">
            Install a skill from this list
          </h2>
          <p className="mt-2 max-w-3xl text-sm leading-6 text-muted-foreground">
            Every skill installs with the skills CLI as{" "}
            <code className="rounded-md bg-foreground/3 px-1.5 py-0.5 font-mono text-[13px] text-foreground">
              npx skills add {"{owner}/{repo}"} --skill {"{name}"}
            </code>
            . A skill is a SKILL.md file, so it works in Claude Code and in
            other agents that load skills. For {first.name}, the first row:
          </p>
          <div className="mt-4">
            <CodeBlockCommand
              __bun__={installCommands.bun}
              __npm__={installCommands.npm}
              __pnpm__={installCommands.pnpm}
              __yarn__={installCommands.yarn}
            />
          </div>
        </section>

        <section aria-labelledby="other-collections" className="pt-14">
          <h2 className={SECTION_HEADING} id="other-collections">
            Related collections
          </h2>
          <ul className="mt-5 grid grid-cols-1 gap-x-10 border-b border-line sm:grid-cols-2 lg:grid-cols-3">
            {others.map((other) => (
              <li key={other.collection.slug} className="border-t border-line">
                <IntentLink
                  className="group flex items-baseline justify-between gap-4 py-3.5 focus-visible:outline-2 focus-visible:outline-brand"
                  href={collectionPath(other.collection.slug)}
                >
                  <span className="font-display text-lg font-semibold tracking-tight text-foreground transition-colors group-hover:text-brand">
                    {other.collection.name} skills
                  </span>
                  <span className="shrink-0 text-[13px] text-muted-foreground tabular-nums">
                    {other.skills.length}
                  </span>
                </IntentLink>
              </li>
            ))}
          </ul>
          <p className="mt-6 text-sm leading-6 text-muted-foreground">
            See{" "}
            <IntentLink className={TEXT_LINK} href={COLLECTIONS_PATH}>
              all collections
            </IntentLink>{" "}
            or{" "}
            <Link className={TEXT_LINK} href="/skills">
              browse every skill
            </Link>{" "}
            ranked by stars.
          </p>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
