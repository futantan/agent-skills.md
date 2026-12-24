import { absoluteUrl, siteConfig } from "./site-config";
import { isRealLicense, skillPath } from "./skill-seo";

const CONTEXT = "https://schema.org";

type Link = { name: string; path: string };

// Skill names, descriptions and tags come from other people's repos, and
// "</script>" inside one would end the script tag early.
export function serializeJsonLd(data: object) {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

export function websiteJsonLd() {
  return {
    "@context": CONTEXT,
    "@type": "WebSite",
    name: siteConfig.site.name,
    alternateName: "Agent Skills",
    url: absoluteUrl("/"),
    potentialAction: {
      "@type": "SearchAction",
      target: {
        "@type": "EntryPoint",
        urlTemplate: `${absoluteUrl("/")}?q={search_term_string}`,
      },
      "query-input": "required name=search_term_string",
    },
  };
}

function listItems(items: Link[], firstPosition: number) {
  return items.map(({ name, path }, index) => ({
    "@type": "ListItem",
    position: firstPosition + index,
    name,
    item: absoluteUrl(path),
  }));
}

export function itemListJsonLd(items: Link[], firstPosition = 1) {
  return {
    "@context": CONTEXT,
    "@type": "ItemList",
    itemListElement: listItems(items, firstPosition),
  };
}

// A named list, for a page that is itself the list: a collection of skills.
export function collectionJsonLd({
  name,
  description,
  path,
  items,
}: {
  name: string;
  description: string;
  path: string;
  items: Link[];
}) {
  return {
    ...itemListJsonLd(items),
    name,
    description,
    url: absoluteUrl(path),
    numberOfItems: items.length,
  };
}

export function breadcrumbJsonLd(items: Link[]) {
  return {
    "@context": CONTEXT,
    "@type": "BreadcrumbList",
    itemListElement: listItems(items, 1),
  };
}

export function faqJsonLd(items: { question: string; answer: string }[]) {
  return {
    "@context": CONTEXT,
    "@type": "FAQPage",
    mainEntity: items.map(({ question, answer }) => ({
      "@type": "Question",
      name: question,
      acceptedAnswer: { "@type": "Answer", text: answer },
    })),
  };
}

// An author's page. The database does not say whether a GitHub account is a
// person or an organization, so the account is left a Thing: naming either
// would be a guess. Google reads a profile only when it is one of the two.
export function profilePageJsonLd(author: {
  slug: string;
  name: string;
  path: string;
  description: string;
  githubUrl: string | null;
  avatarUrl: string | null;
}) {
  return {
    "@context": CONTEXT,
    "@type": "ProfilePage",
    url: absoluteUrl(author.path),
    name: `${author.name} on ${siteConfig.site.name}`,
    description: author.description,
    mainEntity: {
      "@type": "Thing",
      name: author.name,
      alternateName: author.name === author.slug ? undefined : author.slug,
      identifier: author.slug,
      url: absoluteUrl(author.path),
      image: author.avatarUrl ?? undefined,
      sameAs: author.githubUrl ? [author.githubUrl] : undefined,
    },
  };
}

export function skillJsonLd(skill: {
  id: string;
  name: string;
  description: string;
  tags: string[];
  githubUrl: string;
  license: string | null;
}) {
  return {
    "@context": CONTEXT,
    "@type": "SoftwareSourceCode",
    name: skill.name,
    description: skill.description,
    url: absoluteUrl(skillPath(skill.id)),
    codeRepository: skill.githubUrl,
    programmingLanguage: "Markdown",
    keywords: skill.tags.length > 0 ? skill.tags.join(", ") : undefined,
    license: isRealLicense(skill.license)
      ? `https://spdx.org/licenses/${skill.license}.html`
      : undefined,
  };
}
