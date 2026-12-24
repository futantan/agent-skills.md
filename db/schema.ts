import { sql } from "drizzle-orm";
import {
  boolean,
  index,
  integer,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  varchar,
} from "drizzle-orm/pg-core";

export const reposTable = pgTable(
  "repos",
  {
    id: varchar({ length: 255 }).primaryKey(),
    owner: varchar({ length: 128 }).notNull(),
    name: varchar({ length: 128 }).notNull(),
    url: varchar({ length: 512 }).notNull(),
    license: varchar({ length: 128 }),
    stars: integer().notNull().default(0),
    forks: integer().notNull().default(0),
    ownerName: varchar({ length: 128 }),
    ownerUrl: varchar({ length: 512 }),
    ownerAvatarUrl: varchar({ length: 512 }),
    skillsPath: varchar({ length: 255 }).notNull().default("skills"),
    lastParsedAt: timestamp({ withTimezone: true }),
    // When the repository was created on GitHub. Set only by `pnpm radar`, for
    // new repositories someone has looked at: it is what lists them as new.
    githubCreatedAt: timestamp({ withTimezone: true }),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("repos_owner_name_unique").on(table.owner, table.name),
    index("repos_stars_idx").on(table.stars),
  ]
);

export const skillsTable = pgTable(
  "skills",
  {
    id: varchar({ length: 255 }).primaryKey(),
    repoId: varchar({ length: 255 })
      .notNull()
      .references(() => reposTable.id, { onDelete: "cascade" }),
    name: varchar({ length: 128 }).notNull(),
    description: text().notNull(),
    category: varchar({ length: 64 }),
    tags: text()
      .array()
      .notNull()
      .default(sql`'{}'::text[]`),
    authorName: varchar({ length: 128 }),
    authorUrl: varchar({ length: 512 }),
    authorAvatarUrl: varchar({ length: 512 }),
    // Normalized author slug for indexed lookups (computed on insert/update)
    authorSlug: varchar({ length: 128 }),
    // SKILL.md as fetched from GitHub, null until a real file was found
    body: text(),
    bodyPath: varchar({ length: 512 }),
    // sha256 of the body without frontmatter
    bodyHash: varchar({ length: 64 }),
    bodyFetchedAt: timestamp({ withTimezone: true }),
    // When a check found no SKILL.md at bodyPath upstream; null while it is
    // there. The row and its stored body stay.
    goneAt: timestamp({ withTimezone: true }),
    indexable: boolean().notNull().default(false),
    // Primary skill for a copy of it; no FK, repo sync deletes skill rows
    canonicalSkillId: varchar({ length: 255 }),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("skills_category_idx").on(table.category),
    index("skills_repo_id_idx").on(table.repoId),
    index("skills_updated_at_idx").on(table.updatedAt),
    index("skills_tags_gin_idx").using("gin", table.tags),
    // Index for author slug lookups - eliminates full table scans
    index("skills_author_slug_idx").on(table.authorSlug),
    // Index for name searches - partial optimization for LIKE 'prefix%'
    index("skills_name_idx").on(table.name),
    // Partial index for the small selected set (sitemap, related links)
    index("skills_indexable_idx")
      .on(table.indexable)
      .where(sql`"indexable"`),
    // The copies of a skill: read on every skill page, API and Markdown answer
    index("skills_canonical_skill_id_idx")
      .on(table.canonicalSkillId)
      .where(sql`"canonicalSkillId" is not null`),
    // A name page reads every skill that carries its name, in any letter case
    index("skills_lower_name_idx").on(sql`lower(${table.name})`),
    // Trigrams (pg_trgm) let search answer ILIKE '%query%' without a scan
    index("skills_name_trgm_idx").using("gin", table.name.op("gin_trgm_ops")),
    index("skills_description_trgm_idx").using(
      "gin",
      table.description.op("gin_trgm_ops")
    ),
  ]
);
