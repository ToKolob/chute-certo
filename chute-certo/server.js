import express from "express";
import { randomInt } from "node:crypto";
import { neon } from "@neondatabase/serverless";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { nickname } from "./names.js";
const remote = process.env.DATABASE_URL;
if (process.env.NODE_ENV === "production" && !remote)
  throw new Error("DATABASE_URL is required in production");
const sql = remote ? neon(remote, { fullResults: true }) : null;
const db = remote
  ? { query: (q, args = []) => sql.query(q, args) }
  : new PGlite(process.env.DATA_DIR || "./data");
const draw = () => randomInt(1, 1000001);
await db.query(
  "CREATE TABLE IF NOT EXISTS players(id serial primary key,ip inet unique not null,name text unique not null,best int default 0,first_best bigint)",
);
await db.query(
  "CREATE TABLE IF NOT EXISTS rounds(id serial primary key,secret int not null)",
);
await db.query(
  "CREATE TABLE IF NOT EXISTS guesses(id bigserial primary key,player int references players,round_id int references rounds,value int not null,points int not null,created timestamptz default clock_timestamp())",
);
await db.query(
  "CREATE INDEX IF NOT EXISTS top_players ON players(best DESC,first_best)",
);
await db.query(
  "CREATE INDEX IF NOT EXISTS attempts ON guesses(player,round_id,id desc)",
);
await db.query(
  "INSERT INTO rounds(id,secret) SELECT 1,$1 WHERE NOT EXISTS(SELECT FROM rounds)",
  [draw()],
);
await db.query(readFileSync("play.sql", "utf8"));
const app = express();
app.disable("x-powered-by");
app.get("/healthz", (req, res) => res.sendStatus(200));
if (process.env.RENDER === "true") app.set("trust proxy", 1);
if (process.env.TRUST_PROXY) app.set("trust proxy", process.env.TRUST_PROXY);
app.use(express.static("public"), express.json({ limit: "1kb" }));
app.all("/game", async (req, res) => {
  res.set("Cache-Control", "no-store");
  const post = req.method === "POST";
  const { value, round } = req.body || {};
  if (
    post &&
    (!req.is("json") ||
      !Number.isInteger(value) ||
      value < 1 ||
      value > 1000000 ||
      !Number.isInteger(round) ||
      round < 1 ||
      round > 2147483647)
  )
    return res.sendStatus(400);
  if (!post && req.method !== "GET") return res.sendStatus(405);
  const ip = req.ip.replace(/^::ffff:/, "");
  for (let attempt = 0; attempt < 5; attempt++) {
    const response = await db.query("SELECT play($1,$2,$3,$4,$5) AS game", [
      ip,
      nickname(),
      post ? round : null,
      post ? value : null,
      draw(),
    ]);
    if (response.rows[0].game) return res.json(response.rows[0].game);
  }
  res.sendStatus(503);
});
app.use((err, req, res, next) => {
  console.error(err.code || err.name);
  res.sendStatus(err.status || 500);
});
const server = app.listen(process.env.PORT || 3000, "0.0.0.0", () =>
  console.log("Pronto"),
);
for (const sig of ["SIGINT", "SIGTERM"])
  process.once(sig, () =>
    server.close(async () => {
      if (!remote) await db.close();
      process.exit(0);
    }),
  );
