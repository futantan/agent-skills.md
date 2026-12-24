import { JsonLd } from "@/components/json-ld";

const faqItems = [
  {
    question: "What are Agent Skills?",
    answer:
      "Agent Skills are reusable, production-ready capability packs for AI agents. Each skill lives in its own folder and is described by a SKILL.md file with metadata and instructions.",
  },
  {
    question: "What does this agent-skills.md site do?",
    answer:
      "Agent Skills is a curated directory that indexes skill repositories and lets you browse, preview, and download skills in a consistent format.",
  },
  {
    question: "Where are skills stored in a repo?",
    answer:
      "By default, the site scans the skills/ folder. You can also submit a URL that points directly to a specific skills folder.",
  },
  {
    question: "What is required inside SKILL.md?",
    answer:
      "SKILL.md must include YAML frontmatter with at least name and description. The body contains the actual guidance and steps for the agent.",
  },
  {
    question: "How can I submit a repo?",
    answer:
      "Click Submit in the header and paste a GitHub URL that points to a skills folder. We’ll parse it and add any valid skills to the directory.",
  },
];

export function FaqSection() {
  const faqSchema = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqItems.map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: item.answer,
      },
    })),
  };

  return (
    <section className="mx-auto container grid gap-8 px-4 py-16 sm:px-6 lg:grid-cols-[23.5rem_minmax(0,1fr)] lg:gap-10">
      <div>
        <h2 className="font-display text-3xl font-semibold tracking-tight text-foreground">
          FAQ
        </h2>
        <p className="mt-2 text-sm text-muted-foreground">
          Frequently asked questions about Agent Skills.
        </p>
      </div>
      <div className="border-b border-line">
        {faqItems.map((item) => (
          <div key={item.question} className="border-t border-line py-5">
            <h3 className="font-display text-lg font-semibold tracking-tight text-foreground">
              {item.question}
            </h3>
            <p className="mt-1.5 max-w-2xl text-[15px] leading-7 text-foreground/75">
              {item.answer}
            </p>
          </div>
        ))}
      </div>

      <JsonLd data={faqSchema} />
    </section>
  );
}
