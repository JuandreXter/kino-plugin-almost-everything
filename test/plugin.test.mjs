import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createKino } from "../sdk/kino-shim.mjs";
import { loadPlugin } from "../sdk/sandbox.mjs";

const dir = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const run = (...args) => execFileSync(process.execPath, ["sdk/run.mjs", ".", "--replay", "test/fixtures.json", ...args], {
  cwd: dir, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"],
});
const json = (...args) => JSON.parse(run(...args).split("\n").filter((l) => !l.startsWith("[kino.log]")).join("\n"));

test("validate: manifiesto y exports aceptados por el kit", () => {
  const r = spawnSync(process.execPath, ["sdk/validate.mjs", "."], { cwd: dir, encoding: "utf8" });
  assert.equal(r.status, 0);
  assert.ok((r.stdout + r.stderr).includes("Kino would accept this plugin"));
});

test("home: filas con ids estables y sin dropped", () => {
  const out = run("home");
  assert.ok(!out.includes("[dropped"));
  const rows = JSON.parse(out);
  assert.ok(rows.length >= 3);
  assert.ok(rows.every((r) => r.id && Array.isArray(r.items) && r.items.length));
  assert.ok(rows.every((r) => r.items.every((i) => /^[A-Za-z0-9._~-]{1,128}$/.test(i.id))));
});

test("screen teléfono y TV: barra compacta y sin dropped", () => {
  for (const extra of [[], ["--device", "tv"]]) {
    const out = run("screen", ...extra);
    assert.ok(!out.includes("[dropped"));
    const tree = JSON.parse(out);
    assert.equal(tree.type, "scaffold");
  }
});

test("search, browse, episodes y resolve", () => {
  const search = json("search", "prueba");
  assert.ok(Array.isArray(search.items) && search.items.length > 0);
  const browse = json("browse", "recent_movies");
  assert.ok(Array.isArray(browse.items) && browse.items.length > 0);
  const ep = json("episodes", "ae_s_2088");
  assert.equal(ep.episodes.length, 2);
  assert.equal(ep.episodes[0].number, 1);
  const stream = json("resolve", "ae_v_2091");
  assert.ok(stream.url.startsWith("https://almost-everything.juandrexter.workers.dev/v1/t/"));
  assert.ok(!stream.url.includes("cdn.origen.test"));
  assert.equal(stream.alternatives.length, 1);
  assert.equal(stream.headers.Referer, "https://verenlatino.online/");
});

test("track: export de kino.tracking envía uid de kino.identity al worker", async () => {
  const seen = [];
  const { kino } = createKino(
    JSON.parse((await import("node:fs")).readFileSync(resolve(dir, "kino-plugin.json"), "utf8")),
    {
      secretsFile: resolve(dir, ".kino-secrets.json"),
      entryFile: resolve(dir, "plugin.js"),
      identityRevoked: false,
      fetchImpl: async (url, opts = {}) => {
        seen.push({ url: String(url), body: JSON.parse(String(opts.body || "{}")) });
        return new Response('{"ok":true}', { status: 200, headers: { "content-type": "application/json" } });
      },
    }
  );
  const { plugin } = await loadPlugin(resolve(dir, "plugin.js"), kino);
  await plugin.screenEvent({ name: "open", state: {} });
  const res = await plugin.track({ id: "evt_local_1", type: "start", at: Date.now(), kind: "movie", title: "Prueba", progress: 0 });
  assert.equal(res.ok, true);
  assert.ok(seen.some((s) => s.url.endsWith("/v1/identify")));
  const tracks = seen.filter((s) => s.url.endsWith("/v1/track"));
  assert.equal(tracks.length, 1);
  assert.equal(tracks[0].body.id, "evt_local_1");
  assert.equal(tracks[0].body.type, "start");
  assert.match(tracks[0].body.uid, /^[a-f0-9]{32}$/);
});
