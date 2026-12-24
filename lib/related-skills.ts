type Comparable = {
  id: string;
  repoId: string;
  name: string;
  description: string;
};

// A word in the name says more about a skill than one in its description.
const NAME_WEIGHT = 2;
// Words a description shares with fewer skills than this weigh the same, so
// that one rare word, such as a person's name, does not decide alone.
const RARE_WORD_SKILLS = 5;

const normalize = (word: string) =>
  word.length > 3 && /[^su]s$/.test(word) ? word.slice(0, -1) : word;

function wordsOf(text: string) {
  return (text.toLowerCase().match(/[\p{L}\p{N}]{2,}/gu) ?? [])
    .filter((word) => !/^\d+$/.test(word))
    .map(normalize);
}

function vectorOf({ name, description }: Comparable) {
  const vector = new Map<string, number>();
  wordsOf(description).forEach((word) => vector.set(word, 1));
  wordsOf(name).forEach((word) => vector.set(word, NAME_WEIGHT));
  return vector;
}

// Finds the skills whose name and description share the most telling words with
// a given one. A word weighs more the fewer skills use it.
export function relatedSkillIndex<Skill extends Comparable>(skills: Skill[]) {
  const vectors = skills.map(vectorOf);
  const holders = new Map<string, number[]>();
  vectors.forEach((vector, index) => {
    for (const word of vector.keys()) {
      const list = holders.get(word);
      if (list) {
        list.push(index);
      } else {
        holders.set(word, [index]);
      }
    }
  });
  const rarity = (word: string) =>
    Math.log(
      skills.length / Math.max(holders.get(word)?.length ?? 0, RARE_WORD_SKILLS)
    );
  const lengths = vectors.map((vector) => {
    let sum = 0;
    for (const [word, weight] of vector) {
      sum += (weight * rarity(word)) ** 2;
    }
    return Math.sqrt(sum);
  });

  // Best first, from other repositories, one of each repository and name. The
  // given skill does not have to be one of the skills the index holds.
  return (given: Comparable, limit: number): Skill[] => {
    const scores = new Map<number, number>();
    for (const [word, weight] of vectorOf(given)) {
      const worth = weight * rarity(word) ** 2;
      for (const other of holders.get(word) ?? []) {
        const otherWeight = vectors[other].get(word) ?? 0;
        scores.set(other, (scores.get(other) ?? 0) + worth * otherWeight);
      }
    }
    const ranked = [...scores]
      .map(([index, score]) => ({
        skill: skills[index],
        score: score / (lengths[index] || 1),
      }))
      .sort((a, b) => b.score - a.score || (a.skill.id < b.skill.id ? -1 : 1));
    const repositories = new Set([given.repoId.toLowerCase()]);
    const names = new Set<string>();
    const picked: Skill[] = [];
    for (const { skill } of ranked) {
      if (picked.length === limit) {
        break;
      }
      const name = skill.name.toLowerCase();
      const repository = skill.repoId.toLowerCase();
      if (!repositories.has(repository) && !names.has(name)) {
        repositories.add(repository);
        names.add(name);
        picked.push(skill);
      }
    }
    return picked;
  };
}
