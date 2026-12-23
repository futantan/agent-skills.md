// From this many missing skills on, a sync that no longer finds most of a
// repository's stored skills is not believed.
export const MIN_SUSPECT_REMOVALS = 5;

// Which stored skills a sync may delete. A skill the sync did not find was
// removed upstream, unless most of the repository went missing at once: then
// the sync has more likely looked in the wrong folder, as when a repository
// moves its skills from the root into skills/. Those rows stay.
export function skillsToRemove(storedIds: string[], foundIds: string[]) {
  const found = new Set(foundIds);
  const missing = storedIds.filter((id) => !found.has(id));
  const suspect =
    missing.length >= MIN_SUSPECT_REMOVALS &&
    missing.length * 2 > storedIds.length;
  return suspect
    ? { remove: [], kept: missing }
    : { remove: missing, kept: [] };
}
