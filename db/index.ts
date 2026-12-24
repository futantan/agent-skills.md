import { drizzle } from "drizzle-orm/node-postgres";
import { env } from "@/env";

// Limits for the web server only. Next sets NEXT_RUNTIME in the code it
// compiles for the server, so scripts run with tsx keep an unlimited
// connection: they read every stored SKILL.md in one statement.
const webServerLimits =
  process.env.NEXT_RUNTIME === "nodejs"
    ? {
        max: 10,
        // An idle connection stays open, so a request after a quiet spell
        // does not wait for a new one to be set up; the pool's default
        // closes it after ten seconds. Only in production: `next dev` builds
        // a new pool at every hot reload and drops the old one unclosed, so
        // connections that never close add up until the database refuses
        // everyone, the live site included.
        idleTimeoutMillis: process.env.NODE_ENV === "production" ? 0 : 10_000,
        // The network between the server and the database forgets a
        // connection that is silent for 15 minutes. Probes after 30 idle
        // seconds keep it known.
        keepAlive: true,
        keepAliveInitialDelayMillis: 30_000,
        // The slowest statement a page runs takes under two seconds on a
        // quiet database. The limit is far above that: right after a deploy
        // every page is rendered again at once, and a slow page is better
        // than an error for a crawler. A statement that runs away is still
        // stopped, so it cannot hold a connection for good.
        statement_timeout: 15000,
        idle_in_transaction_session_timeout: 15000,
        // A request that gets no connection fails instead of waiting forever.
        connectionTimeoutMillis: 15000,
      }
    : {};

export const db = drizzle({
  connection: { connectionString: env.DATABASE_URL, ...webServerLimits },
});
