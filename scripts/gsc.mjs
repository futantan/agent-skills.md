// Reads Google Search Console with a service account key.
//   node scripts/gsc.mjs sites
//   node scripts/gsc.mjs query <siteUrl> '<json body for searchanalytics.query>'
//   node scripts/gsc.mjs inspect <siteUrl> <pageUrl>
//   node scripts/gsc.mjs sitemaps <siteUrl>
//   node scripts/gsc.mjs raw <METHOD> <url> ['<json body>']
// The key comes from $GSC_SERVICE_ACCOUNT_JSON (its JSON text) or $GSC_KEY_FILE.
import { createSign } from "node:crypto";
import { readFileSync } from "node:fs";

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

async function call(url, body, method) {
  const response = await fetch(url, {
    method: method ?? (body ? "POST" : "GET"),
    headers: {
      Authorization: `Bearer ${await accessToken()}`,
      "content-type": "application/json",
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await response.text();
  if (!response.ok) throw new Error(`${response.status} ${text.slice(0, 600)}`);
  return text ? JSON.parse(text) : { ok: true, status: response.status };
}

const [command, site, arg] = process.argv.slice(2);
const API = "https://www.googleapis.com/webmasters/v3";
const siteUrl = site ? encodeURIComponent(site) : "";
const result =
  command === "sites"
    ? await call(`${API}/sites`)
    : command === "query"
      ? await call(
          `${API}/sites/${siteUrl}/searchAnalytics/query`,
          JSON.parse(arg)
        )
      : command === "sitemaps"
        ? await call(`${API}/sites/${siteUrl}/sitemaps`)
        : command === "inspect"
          ? await call(
              "https://searchconsole.googleapis.com/v1/urlInspection/index:inspect",
              {
                inspectionUrl: arg,
                siteUrl: site,
              }
            )
          : command === "raw"
            ? await call(
                arg,
                process.argv[5] ? JSON.parse(process.argv[5]) : undefined,
                site
              )
            : (() => {
                throw new Error(
                  "usage: sites | query <site> <json> | sitemaps <site> | inspect <site> <url>"
                );
              })();
console.log(JSON.stringify(result, null, 1));
