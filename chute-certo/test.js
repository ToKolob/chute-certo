import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtemp } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import { total } from "./names.js";
assert(total > 1e6);
import { tmpdir } from "node:os";
import { join } from "node:path";
const dir = await mkdtemp(join(tmpdir(), "chute-"));
let proc;
async function start() {
  proc = spawn(process.execPath, ["server.js"], {
    env: {
      ...process.env,
      DATABASE_URL: "",
      DATA_DIR: dir,
      PORT: "3432",
      TRUST_PROXY: "loopback",
    },
    stdio: ["ignore", "pipe", "inherit"],
  });
  await once(proc.stdout, "data");
}
async function stop() {
  proc.kill();
  await once(proc, "exit");
}
async function play(ip, value, round = 1) {
  const r = await fetch("http://127.0.0.1:3432/game", {
    method: value === undefined ? "GET" : "POST",
    headers: {
      "content-type": "application/json",
      "x-forwarded-for": "192.0.2." + ip,
    },
    body: value === undefined ? undefined : JSON.stringify({ value, round }),
  });
  return r.ok ? r.json() : r.status;
}
try {
  await start();
  const a = await play(1);
  assert.notEqual(a.name, (await play(2)).name);
  assert.equal(await play(1, 0), 400);
  assert.equal(await play(1, 1000001), 400);
  await stop();
  const db = new PGlite(dir);
  await db.query("update rounds set secret=400000");
  await db.close();
  await start();
  assert.equal((await play(1, 399999)).best, 990);
  assert.equal((await play(2, 400001)).top[0].name, a.name);
  const win = await play(3, 400000);
  assert.equal(win.round, 2);
  assert.equal(win.top[0].best, 1000);
  assert.equal((await play(1, 400000)).tries, 0);
  await stop();
  await start();
  const saved = await play(1);
  assert.equal(saved.name, a.name);
  assert.deepEqual(saved.top, win.top);
  assert.equal(saved.round, 2);
  console.log("OK", total);
} finally {
  proc?.kill();
}
