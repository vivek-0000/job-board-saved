import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createApp } from "../server.js";

// Each test gets its own temporary file, so real saved jobs are never touched.
async function setup(t) {
  const dir = await mkdtemp(join(tmpdir(), "saved-"));
  const savedPath = join(dir, "saved.json");
  const servers = [];
  t.after(async () => {
    for (const s of servers) {
      s.closeAllConnections();
      s.close();
    }
    await rm(dir, { recursive: true, force: true });
  });
  async function start() {
    const server = createApp({ savedPath });
    servers.push(server);
    await new Promise((resolve) => server.listen(0, resolve));
    const base = `http://localhost:${server.address().port}/api/saved`;
    return {
      post: (body) => fetch(base, { method: "POST", body }),
      save: (jobId) => fetch(base, { method: "POST", body: JSON.stringify({ jobId }) }),
      remove: (id) => fetch(`${base}/${id}`, { method: "DELETE" }),
      ids: async () => (await (await fetch(base)).json()).map((j) => j.id),
    };
  }
  return start;
}

test("saves and lists a job", async (t) => {
  const api = await (await setup(t))();
  assert.deepEqual(await api.ids(), []);
  assert.equal((await api.save("j2")).status, 201);
  assert.deepEqual(await api.ids(), ["j2"]);
});

test("saving twice keeps one copy", async (t) => {
  const api = await (await setup(t))();
  await api.save("j2");
  assert.equal((await api.save("j2")).status, 200);
  assert.deepEqual(await api.ids(), ["j2"]);
});

test("saves made at the same time are all kept", async (t) => {
  const api = await (await setup(t))();
  await Promise.all(["j1", "j2", "j3", "j4"].map(api.save));
  assert.deepEqual((await api.ids()).sort(), ["j1", "j2", "j3", "j4"]);
});

test("an unknown job id gets a clear error", async (t) => {
  const api = await (await setup(t))();
  const res = await api.save("nope");
  assert.equal(res.status, 404);
  assert.match((await res.json()).error, /nope/);
  assert.deepEqual(await api.ids(), []);
});

test("a bad request body gets a 400", async (t) => {
  const api = await (await setup(t))();
  for (const body of ["", "not json", "null", "{}", '{"jobId":5}', "x".repeat(5000)]) {
    assert.equal((await api.post(body)).status, 400, body.slice(0, 20));
  }
});

test("removes a saved job, and reports one that is not saved", async (t) => {
  const api = await (await setup(t))();
  await api.save("j1");
  await api.save("j2");
  assert.equal((await api.remove("j1")).status, 204);
  assert.deepEqual(await api.ids(), ["j2"]);
  assert.equal((await api.remove("j1")).status, 404);
});

test("saved jobs survive a new server", async (t) => {
  const start = await setup(t);
  await (await start()).save("j6");
  assert.deepEqual(await (await start()).ids(), ["j6"]);
});
