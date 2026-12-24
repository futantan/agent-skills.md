import { PageTitle } from "@/components/page-intro";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { pageMetadata } from "@/lib/page-metadata";
import type { Metadata } from "next";
import Link from "next/link";
import { SubmitForm } from "./submit-form";

export const metadata: Metadata = {
  ...pageMetadata({
    title: "Submit a Skills Repository",
    description:
      "Paste a GitHub repository link to add its Agent Skills to the directory. Every SKILL.md with a name and description is listed.",
    path: "/submit",
  }),
  alternates: { canonical: "/submit" },
};

const STEPS = [
  {
    title: "What is listed",
    text: (
      <>
        Every SKILL.md in the repository whose frontmatter has a name and a
        description. The{" "}
        <Link
          className="font-semibold text-foreground underline decoration-brand/50 underline-offset-4 transition-colors hover:text-brand"
          href="/tools/skill-md-validator"
        >
          SKILL.md validator
        </Link>{" "}
        checks a file before you submit.
      </>
    ),
  },
  {
    title: "What you get",
    text: "A page for the repository and one for each skill, with its SKILL.md and an install command. Listing is free.",
  },
  {
    title: "Already listed?",
    text: "Submit the repository again to read its list of skills, stars and license again at once.",
  },
];

export default function SubmitPage() {
  return (
    <div className="min-h-screen bg-background flex flex-col">
      <SiteHeader />

      <main className="mx-auto container grid flex-1 content-start gap-x-16 gap-y-9 px-4 py-8 sm:px-6 sm:py-14 lg:grid-cols-[minmax(0,1fr)_30rem] lg:grid-rows-[auto_1fr]">
        <div>
          <PageTitle>Add skills to the website.</PageTitle>
          <p className="mt-5 max-w-[60ch] text-lg leading-8 text-foreground/80">
            Paste a GitHub repo link. We will add its skills to the site
            automatically.
          </p>
        </div>

        {/* Before the notes on a phone, beside them on a wide screen. */}
        <div className="lg:col-start-2 lg:row-span-2 lg:row-start-1">
          <SubmitForm />
        </div>

        <ul className="max-w-[60ch] self-start border-b border-line text-base leading-7 text-foreground/80">
          {STEPS.map(({ title, text }) => (
            <li key={title} className="border-t border-line py-4">
              <h2 className="font-display text-lg font-semibold tracking-tight text-foreground">
                {title}
              </h2>
              <p className="mt-0.5">{text}</p>
            </li>
          ))}
        </ul>
      </main>

      <SiteFooter />
    </div>
  );
}
