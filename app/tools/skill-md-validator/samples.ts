// What the validator opens with: a skill that meets every check.
export const EXAMPLE_FOLDER = "changelog-entry";
export const EXAMPLE = `---
name: changelog-entry
description: Writes a changelog entry from the commits since the last release. Use when the user asks for release notes, a changelog or a summary of what changed.
license: MIT
compatibility: Requires git and a repository with release tags
metadata:
  version: "1.0"
allowed-tools: Bash(git:*) Read Edit
---

# Changelog entry

Turn the commits since the last release into an entry that a user of the project can read. Leave out changes that a user cannot notice.

## Steps

1. Find the last release tag and list the commits after it:

   \`\`\`bash
   git log "$(git describe --tags --abbrev=0)"..HEAD --oneline
   \`\`\`

2. Open the diff of a commit when its message does not say what changed for the user.
3. Sort the changes into Added, Changed, Fixed and Removed. Leave out an empty group.
4. Write one line for each change. Start with what the user can now do or no longer has to do.
5. Add the entry at the top of CHANGELOG.md, under the new version and the date.
6. Show the entry to the user before you commit it.

## Example

\`\`\`markdown
## 2.4.0 (2026-03-02)

### Added

- Export a report as CSV from the report page.

### Fixed

- The date filter includes the last day again.
\`\`\`

## Edge cases

- No release tag: ask the user which commit to start from.
- A breaking change: put it first and say what the user has to change.
- Merge commits and version bumps: skip them.
- No change a user can notice: say so, and ask if an entry is needed at all.
`;

export const TEMPLATE_FOLDER = "my-skill";
export const TEMPLATE = `---
name: my-skill
description: Says what the skill does in one sentence. Use when the user asks for this task or names one of its keywords.
license: MIT
metadata:
  version: "1.0"
---

# My skill

One or two sentences on the result the agent should reach.

## Steps

1. The first thing to do, with the command to run:

   \`\`\`bash
   echo "replace this command"
   \`\`\`

2. The next step.
3. How to check that the result is right.

## Example

What the user asks, and what a good answer looks like.

## Edge cases

- What can go wrong, and what to do then.
`;
