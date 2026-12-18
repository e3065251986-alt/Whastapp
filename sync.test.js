import test from "node:test";
import assert from "node:assert/strict";
import { open, ingest, generate } from "./store.js";
import { upload } from "./sync.js";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
const morning = Date.parse("2026-01-03T08:00:00-05:00");
const msg = (id, remoteJid = "123@g.us") => ({
  key: { id, remoteJid },
  message: { conversation: "请开会 " + id },
});
test("Lima windows, duplicate delivery, status exclusion and missed slots", () => {
  const db = open(":memory:");
  db.prepare("UPDATE meta SET start=?").run(morning - 10000);
  for (const id of ["a", "a"]) ingest(db, msg(id), morning - 100);
  ingest(db, msg("b", "12@s.whatsapp.net"), morning);
  ingest(db, msg("x", "status@broadcast"), morning);
  generate(db, morning - 1);
  assert.equal(db.prepare("SELECT count(*) n FROM reports").get().n, 0);
  for (let i = 0; i < 2; i++) generate(db, morning + 86400000);
  const r = db.prepare("SELECT body FROM reports ORDER BY slot").all();
  assert.equal(r.length, 3);
  assert.match(r[0].body, /08:00.*\n共 1 .*\n[^]*开会 a/);
  assert.match(r[1].body, /17:00.*\n共 1 .*\n[^]*开会 b/);
  assert.match(r[2].body, /共 0 条/);
});
test("fail closed and retry only pending data", () => {
  const db = open(":memory:");
  ingest(db, msg("a"));
  const info = {
    full_name: "e3065251986-alt/Whastapp-messages",
    permissions: { push: true },
    private: false,
  };
  let writes = 0;
  const api = (path, payload) => {
    if (!path) return info;
    writes++;
    assert.match(Buffer.from(payload.content, "base64").toString(), /请开会/);
  };
  assert.throws(() => upload(db, api));
  assert.equal(writes, 0);
  info.private = true;
  upload(db, api);
  upload(db, api);
  assert.equal(writes, 1);
});
test("MCP client can read local reports", async () => {
  const c = new Client({ name: "test", version: "1" });
  try {
    await c.connect(
      new StdioClientTransport({
        command: process.execPath,
        args: [import.meta.dirname + "/mcp.js"],
        env: { WA_TEST_DB: "memory" },
      }),
    );
    assert.equal((await c.listTools()).tools.length, 2);
    assert.equal(
      (await c.callTool({ name: "latest_reports", arguments: {} })).content[0]
        .text,
      "[]",
    );
  } finally {
    await c.close();
  }
});
