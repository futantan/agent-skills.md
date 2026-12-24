// Reads Google Search Console with a service account key.
//   node scripts/gsc.mjs sites
//   node scripts/gsc.mjs query <siteUrl> '<json body for searchanalytics.query>'
//   node scripts/gsc.mjs inspect <siteUrl> <pageUrl>
//   node scripts/gsc.mjs sitemaps <siteUrl>
//   node scripts/gsc.mjs raw <METHOD> <url> ['<json body>']
// and, for agent-skills.md itself:
//   node scripts/gsc.mjs report [days]     search traffic by page type, best queries
//   node scripts/gsc.mjs sample [count]    what Google says about URLs of the sitemap;
//                                          200 take about five minutes
//   node scripts/gsc.mjs archive <startDate> <endDate> <directory>
// The key comes from $GSC_SERVICE_ACCOUNT_JSON (its JSON text) or $GSC_KEY_FILE.
import { createSign } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const API = "https://www.googleapis.com/webmasters/v3";
const PROPERTY = "sc-domain:agent-skills.md";
const SITEMAP_URL = "https://agent-skills.md/sitemap.xml";
const TOKEN_URL = "https://oauth2.googleapis.com/token";
const raw =
  process.env.GSC_SERVICE_ACCOUNT_JSON ??
  readFileSync(process.env.GSC_KEY_FILE, "utf8");
const key = JSON.parse(raw);
const b64 = (value) => Buffer.from(JSON.stringify(value)).toString("base64url");

async function accessToken() {
  const now = Math.floor(Date.now() / 1000);
  const unsigned = `${b64({ alg: "RS256", typ: "JWT" })}.${b64({
    iss: key.client_email,
    scope:
      "https://www.googleapis.com/auth/webmasters https://www.googleapis.com/auth/siteverification",
    aud: TOKEN_URL,
    iat: now,
    exp: now + 3000,
  })}`;
  const signature = createSign("RSA-SHA256")
    .update(unsigned)
    .sign(key.private_key, "base64url");
  const response = await fetch(TOKEN_URL, {
    method: "POST",
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion: `${unsigned}.${signature}`,
    }),
  });
  const body = await response.json();
  if (!body.access_token)
    throw new Error(`token: ${response.status} ${JSON.stringify(body)}`);
  return body.access_token;
}

let token;

async function call(url, body, method) {
  token ??= accessToken();
  const response = await fetch(url, {
    method: method ?? (body ? "POST" : "GET"),
    headers: {
      Authorization: `Bearer ${await token}`,
      "content-type": "application/json",
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await response.text();
  if (!response.ok) throw new Error(`${response.status} ${text.slice(0, 600)}`);
  return text ? JSON.parse(text) : { ok: true, status: response.status };
}

const query = (site, body) =>
  call(`${API}/sites/${encodeURIComponent(site)}/searchAnalytics/query`, body);

const inspect = (site, url) =>
  call("https://searchconsole.googleapis.com/v1/urlInspection/index:inspect", {
    inspectionUrl: url,
    siteUrl: site,
  });

// Every row of a range; the API answers at most 25,000 at a time.
async function allRows(startDate, endDate, dimensions) {
  const rowLimit = 25000;
  const rows = [];
  for (;;) {
    const { rows: next = [] } = await query(PROPERTY, {
      startDate,
      endDate,
      dimensions,
      rowLimit,
      startRow: rows.length,
    });
    rows.push(...next);
    if (next.length < rowLimit) return rows;
  }
}

// The first pattern that matches wins. A section's own index (/skills, /repos,
// /guides ...) and the home page's old ?page= addresses count as other, so a
// type holds only pages made from one template.
const PAGE_TYPES = [
  ["home", /^\/$/],
  ["new", /^\/skills\/new$/],
  ["popular", /^\/skills\/popular$/],
  ["skill", /^\/skills\/[^/?]+\/[^/?]+\/[^?]/],
  ["skill name", /^\/skill\/[^?]/],
  ["repository", /^\/repos\/[^/?]+\/[^?]/],
  ["author", /^\/authors\/[^?]/],
  ["collection", /^\/collections\/[^?]/],
  ["guide", /^\/guides\/[^?]/],
  ["tool", /^\/tools\/[^?]/],
  ["best list", /^\/best-/],
  ["tag", /^\/tags\/[^?]/],
  ["category", /^\/categories\/[^?]/],
  ["report", /^\/reports\/[^?]/],
  ["other", /^/],
];
const TYPE_NAMES = PAGE_TYPES.map(([type]) => type);

const pathOf = (url) => {
  const { pathname, search } = new URL(url);
  return pathname + search;
};
const pageType = (url) =>
  PAGE_TYPES.find(([, pattern]) => pattern.test(pathOf(url)))[0];

// "agent skills md", "agent-skills.md", "agentskills.md". The singular "agent
// skill.md" is left out: it asks about the file, which our guides answer.
const isBrand = (text) => /\bagents?[\s._-]*skills[\s._-]*md\b/i.test(text);

const sum = (rows, field) => rows.reduce((total, row) => total + row[field], 0);
const byBest = (a, b) => b.clicks - a.clicks || b.impressions - a.impressions;
const percent = (part, whole) =>
  whole ? `${((100 * part) / whole).toFixed(1)}%` : "-";

// Columns padded to their widest cell: numbers right, text left.
function table(rows) {
  const widths = rows[0].map((_, column) =>
    Math.max(...rows.map((row) => String(row[column]).length))
  );
  return rows
    .map((row) =>
      row
        .map((cell, column) =>
          /^([\d.]+%?|-)$/.test(rows.at(-1)[column])
            ? String(cell).padStart(widths[column])
            : String(cell).padEnd(widths[column])
        )
        .join("  ")
        .trimEnd()
    )
    .join("\n");
}

async function report(days = "28") {
  if (!/^[1-9]\d*$/.test(days)) throw new Error("report [days]: a number");
  // Search Console needs about three days to finish a day's figures.
  const dayBefore = (count) =>
    new Date(Date.now() - count * 86400000).toISOString().slice(0, 10);
  const endDate = dayBefore(3);
  const startDate = dayBefore(3 + Number(days) - 1);
  const [pages, queries, pairs] = await Promise.all([
    allRows(startDate, endDate, ["page"]),
    allRows(startDate, endDate, ["query"]),
    allRows(startDate, endDate, ["query", "page"]),
  ]);

  const typeRow = (name, inType) => {
    const ofType = pages.filter(({ keys }) => inType(keys[0]));
    const known = pairs.filter(({ keys }) => inType(keys[1]));
    const notBrand = known.filter(({ keys }) => !isBrand(keys[0]));
    const knownImpressions = sum(known, "impressions");
    return [
      name,
      ofType.length,
      ofType.filter(({ clicks }) => clicks > 0).length,
      sum(ofType, "impressions"),
      sum(ofType, "clicks"),
      knownImpressions,
      percent(sum(notBrand, "impressions"), knownImpressions),
    ];
  };

  // A query's own row counts a search once however many pages it showed; the
  // page named beside it is the one shown most.
  const topPage = new Map();
  for (const { keys, impressions } of pairs) {
    const [text, page] = keys;
    if (impressions > (topPage.get(text)?.impressions ?? 0))
      topPage.set(text, { page, impressions });
  }
  const queryTable = (rows) =>
    rows.length === 0
      ? "none"
      : table([
          ["clicks", "impressions", "position", "query", "page"],
          ...rows.map(({ keys: [text], clicks, impressions, position }) => [
            clicks,
            impressions,
            position.toFixed(1),
            // Whole prompts get searched for.
            text.length > 70 ? `${text.slice(0, 69)}…` : text,
            topPage.has(text) ? pathOf(topPage.get(text).page) : "(hidden)",
          ]),
        ]);
  const others = queries.filter(({ keys }) => !isBrand(keys[0])).sort(byBest);

  return [
    `Google search, ${startDate} to ${endDate} (${days} days), ${PROPERTY}`,
    table([
      [
        "page type",
        "pages shown",
        "pages clicked",
        "impressions",
        "clicks",
        "with query",
        "not brand",
      ],
      ...TYPE_NAMES.map((name) =>
        typeRow(name, (url) => pageType(url) === name)
      ),
      typeRow("total", () => true),
    ]),
    `Pages, impressions and clicks come from the page dimension. Google hides rare
queries, so rows by query add up to less: "with query" is the impressions whose
query is known, and "not brand" is the share of those without the site's name.`,
    `Ten best queries that are not the brand\n${queryTable(others.slice(0, 10))}`,
    `Not the brand, position 5 to 20, 20 impressions or more\n${queryTable(
      others.filter(
        ({ position, impressions }) =>
          position >= 5 && position <= 20 && impressions >= 20
      )
    )}`,
  ].join("\n\n");
}

// The same number from each type while it has URLs left, spaced evenly through
// the sitemap, so that two runs on one sitemap inspect the same URLs.
function spread(urls, count) {
  const groups = TYPE_NAMES.map((type) =>
    urls.filter((url) => pageType(url) === type)
  );
  const quotas = groups.map(() => 0);
  let left = Math.min(count, urls.length);
  while (left > 0) {
    groups.forEach((group, index) => {
      if (left > 0 && quotas[index] < group.length) {
        quotas[index] += 1;
        left -= 1;
      }
    });
  }
  return groups.flatMap((group, index) =>
    Array.from(
      { length: quotas[index] },
      (_, place) => group[Math.floor((place * group.length) / quotas[index])]
    )
  );
}

async function sample(count = "40") {
  // Google allows 2,000 inspections a day.
  if (!/^[1-9]\d*$/.test(count) || Number(count) > 200)
    throw new Error("sample [count]: 1 to 200");
  const response = await fetch(SITEMAP_URL);
  if (!response.ok) throw new Error(`${SITEMAP_URL}: ${response.status}`);
  const urls = [
    ...(await response.text()).matchAll(/<loc>([^<]+)<\/loc>/g),
  ].map(([, url]) => url.replaceAll("&amp;", "&"));
  const chosen = spread(urls, Number(count));

  const results = [];
  const waiting = [...chosen];
  const worker = async () => {
    for (let url = waiting.shift(); url; url = waiting.shift()) {
      const status = await inspect(PROPERTY, url).then(
        ({ inspectionResult }) => inspectionResult.indexStatusResult,
        (error) => ({ coverageState: `Inspection failed: ${error.message}` })
      );
      results.push({ url, ...status });
    }
  };
  await Promise.all(Array.from({ length: 5 }, worker));

  const states = [...new Set(results.map((result) => result.coverageState))];
  const counts = TYPE_NAMES.flatMap((type) =>
    states.map((state) => [
      type,
      state,
      results.filter(
        ({ url, coverageState }) =>
          pageType(url) === type && coverageState === state
      ).length,
    ])
  ).filter(([, , pages]) => pages > 0);
  const moved = results.filter(
    ({ googleCanonical, userCanonical }) =>
      googleCanonical && googleCanonical !== userCanonical
  );

  return [
    `${chosen.length} of the ${urls.length} URLs in ${SITEMAP_URL}, ${new Date().toISOString().slice(0, 10)}`,
    table([["page type", "coverage state", "pages"], ...counts]),
    table([
      ["all types", "pages"],
      ...states.map((state) => [
        state,
        results.filter(({ coverageState }) => coverageState === state).length,
      ]),
    ]),
    `Google's canonical differs from the page's\n${
      moved
        .map(
          ({ url, googleCanonical, userCanonical }) =>
            `${url}\n  page: ${userCanonical ?? "none"}\n  Google: ${googleCanonical}`
        )
        .join("\n") || "none"
    }`,
  ].join("\n\n");
}

// Google deletes data after 16 months. A file that exists is kept: a later run
// over the same dates may hold less.
async function archive(startDate, endDate, directory) {
  if (!directory) throw new Error("archive <startDate> <endDate> <directory>");
  mkdirSync(directory, { recursive: true });
  const lines = [];
  for (const dimensions of [
    ["query", "page"],
    ["page"],
    ["query"],
    ["date"],
    ["country"],
  ]) {
    const name = `${startDate}_${endDate}_${dimensions.join("-")}.json`;
    const file = join(directory, name);
    if (existsSync(file)) {
      lines.push(`${name}: exists, kept`);
      continue;
    }
    const rows = await allRows(startDate, endDate, dimensions);
    writeFileSync(file, JSON.stringify(rows));
    lines.push(
      `${name}: ${rows.length} rows, ${sum(rows, "clicks")} clicks, ${sum(rows, "impressions")} impressions`
    );
  }
  return lines.join("\n");
}

const COMMANDS = {
  sites: () => call(`${API}/sites`),
  query: (site, body) => query(site, JSON.parse(body)),
  sitemaps: (site) => call(`${API}/sites/${encodeURIComponent(site)}/sitemaps`),
  inspect,
  raw: (method, url, body) =>
    call(url, body ? JSON.parse(body) : undefined, method),
  report,
  sample,
  archive,
};

const [command, ...args] = process.argv.slice(2);
if (!Object.hasOwn(COMMANDS, command ?? ""))
  throw new Error(
    "usage: sites | query <site> <json> | sitemaps <site> | inspect <site> <url> | raw <method> <url> [json] | report [days] | sample [count] | archive <start> <end> <directory>"
  );
const result = await COMMANDS[command](...args);
console.log(
  typeof result === "string" ? result : JSON.stringify(result, null, 1)
);
