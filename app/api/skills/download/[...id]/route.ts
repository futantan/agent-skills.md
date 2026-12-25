import { db } from "@/db";
import { reposTable, skillsTable } from "@/db/schema";
import { env } from "@/env";
import { fetchBlobContent, fetchSkillFolder } from "@/lib/github-files";
import {
  joinSkillsPath,
  parseSkillId,
  resolveSkillsPath,
} from "@/lib/skill-path";
import { absoluteUrl } from "@/lib/site-config";
import { skillGithubUrl, skillPath } from "@/lib/skill-seo";
import archiver from "archiver";
import { NextResponse } from "next/server";
import { PassThrough, Readable } from "node:stream";
import { eq } from "drizzle-orm";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ id: string | string[] }> };

async function skillParamsOf({ params }: RouteContext) {
  const { id } = await params;
  return parseSkillId(Array.isArray(id) ? id.join("/") : id);
}

const invalidId = () =>
  NextResponse.json({ error: "Invalid skill id." }, { status: 400 });

// Building the zip costs a GitHub request per file, and crawlers followed the
// link on every skill page. The page's button posts a form, which crawlers do
// not submit; an address fetched with GET leads back to the skill's page.
export async function GET(_request: Request, context: RouteContext) {
  const skillParams = await skillParamsOf(context);
  if (!skillParams) {
    return invalidId();
  }
  const { owner, repo, skillDir } = skillParams;
  return new Response(null, {
    status: 302,
    headers: {
      Location: absoluteUrl(skillPath(`${owner}/${repo}/${skillDir}`)),
    },
  });
}

export async function POST(_request: Request, context: RouteContext) {
  const skillParams = await skillParamsOf(context);
  if (!skillParams) {
    return invalidId();
  }

  const { owner, repo, skillDir } = skillParams;
  const repoId = `${owner}/${repo}`;
  const [repoRow] = await db
    .select({
      skillsPath: reposTable.skillsPath,
      bodyPath: skillsTable.bodyPath,
      goneAt: skillsTable.goneAt,
    })
    .from(reposTable)
    .leftJoin(skillsTable, eq(skillsTable.id, `${repoId}/${skillDir}`))
    .where(eq(reposTable.id, repoId))
    .limit(1);
  // The site's GitHub token is spent only on repositories it lists.
  if (!repoRow) {
    return NextResponse.json(
      { error: "Repository is not listed." },
      { status: 404 }
    );
  }
  // Nor on a skill known to be gone from its repository: there is no folder
  // to pack.
  if (repoRow.goneAt) {
    return NextResponse.json(
      { error: "Skill was removed from its repository." },
      { status: 410 }
    );
  }
  const basePath = resolveSkillsPath(repoRow.skillsPath);
  const configuredPrefix = joinSkillsPath(basePath, skillDir);

  try {
    const { entries, prefix: prefixRoot } = await fetchSkillFolder({
      owner,
      repo,
      basePath,
      skillDir,
      bodyPath: repoRow.bodyPath,
      token: env.GITHUB_TOKEN,
    });
    const prefix = prefixRoot ? `${prefixRoot}/` : "";
    const files = entries.filter(
      (entry) => entry.type === "blob" && entry.path.startsWith(prefix)
    );

    if (!files.length) {
      return NextResponse.json(
        { error: "Skill folder not found." },
        { status: 404 }
      );
    }

    const archive = archiver("zip", { zlib: { level: 9 } });
    const stream = new PassThrough();

    archive.on("error", (error) => {
      console.error("skills.download archive error", {
        owner,
        repo,
        prefix,
        error,
      });
      stream.destroy(error);
    });

    archive.pipe(stream);

    for (const file of files) {
      try {
        const blob = await fetchBlobContent(
          owner,
          repo,
          file.sha,
          env.GITHUB_TOKEN
        );
        const contents = Buffer.from(blob.content, "base64");
        const relativePath = file.path.slice(prefix.length);
        archive.append(contents, { name: relativePath });
      } catch (error) {
        console.error("skills.download file error", {
          owner,
          repo,
          path: file.path,
          error,
        });
        throw error;
      }
    }

    archive.finalize();

    const filename = `${skillDir.split("/").pop() ?? skillDir}.zip`;
    const webStream = Readable.toWeb(stream) as ReadableStream;

    return new Response(webStream, {
      headers: {
        "Content-Type": "application/zip",
        "Content-Disposition": `attachment; filename="${filename}"`,
      },
    });
  } catch (error) {
    console.error("skills.download failed", {
      owner,
      repo,
      prefix: configuredPrefix,
      error,
    });
    // Temporary and uncached: the zip works again once GitHub answers.
    return new Response(null, {
      status: 303,
      headers: {
        Location: skillGithubUrl(repoId, repoRow?.bodyPath ?? null),
        "Cache-Control": "no-store",
      },
    });
  }
}
