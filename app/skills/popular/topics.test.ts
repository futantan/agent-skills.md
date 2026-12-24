import { describe, expect, it } from "vitest";

import { groupByTopic } from "./topics";

const skill = (name: string, description: string) => ({
  id: `owner/repo/${name}`,
  repoId: "owner/repo",
  name,
  description,
  category: null,
  tags: [],
});

const topics = (...skills: ReturnType<typeof skill>[]) =>
  groupByTopic(skills).map(({ id, skills: members }) => [
    id,
    members.map(({ name }) => name),
  ]);

describe("groupByTopic", () => {
  it("lets a name decide before any topic's description terms", () => {
    // "refactoring" alone would put it in code review, an earlier topic.
    expect(topics(skill("postgres-pro", "Query refactoring."))).toEqual([
      ["data", ["postgres-pro"]],
    ]);
  });

  it("lists every skill once, in the order given, and the rest under More", () => {
    expect(
      topics(
        skill("interview-prep", "Practice questions."),
        skill("vue", "Vue 3."),
        skill("react", "React components and pull requests.")
      )
    ).toEqual([
      ["frontend", ["vue", "react"]],
      ["more", ["interview-prep"]],
    ]);
  });
});
