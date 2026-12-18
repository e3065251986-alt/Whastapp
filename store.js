import { dirname } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { createHash } from "node:crypto";
import { mkdirSync } from "node:fs";

export function open(file = ".state/messages.sqlite") {
  if (file !== ":memory:")
    mkdirSync(dirname(file), { recursive: true, mode: 0o700 });
  const db = new DatabaseSync(file);
  db.exec(`PRAGMA busy_timeout=5000;
    CREATE TABLE IF NOT EXISTS messages(id TEXT PRIMARY KEY, chat TEXT, sender TEXT, body TEXT, sent INTEGER, received INTEGER, uploaded INTEGER DEFAULT 0);
    CREATE TABLE IF NOT EXISTS reports(slot INTEGER PRIMARY KEY, body TEXT, uploaded INTEGER DEFAULT 0);
    CREATE TABLE IF NOT EXISTS meta(start INTEGER);`);
  db.prepare(
    "INSERT INTO meta SELECT ? WHERE NOT EXISTS(SELECT 1 FROM meta)",
  ).run(Date.now());
  return db;
}

export function ingest(db, m, now = Date.now()) {
  const { remoteJid: chat, participant, fromMe, id } = m.key || {};
  const body = m.message?.conversation || m.message?.extendedTextMessage?.text;
  if (!id || !/@(s\.whatsapp\.net|g\.us|lid)$/.test(chat) || !body?.trim())
    return;
  const sender = fromMe ? "我" : participant || chat;
  const key = createHash("sha256")
    .update(JSON.stringify([chat, sender, id]))
    .digest("hex");
  db.prepare(
    "INSERT OR IGNORE INTO messages(id,chat,sender,body,sent,received) VALUES(?,?,?,?,?,?)",
  ).run(key, chat, sender, body, Number(m.messageTimestamp) * 1000 || now, now);
}

// Lima is UTC-5 year round. Use arrival time so late messages enter the next report.
export function slotAt(now) {
  const day = Math.floor(now / 86400000) * 86400000;
  const hour = (now - day) / 3600000;
  return day + (hour >= 22 ? 22 : hour >= 13 ? 13 : -2) * 3600000;
}

export function summarize(rows) {
  const chats = new Map();
  for (const r of rows) {
    if (!chats.has(r.chat)) chats.set(r.chat, []);
    chats.get(r.chat).push(r);
  }
  const lines = [`共 ${rows.length} 条文字消息，涉及 ${chats.size} 个会话。`];
  for (const [chat, items] of chats) {
    lines.push(`\n${chat}（${items.length} 条）`);
    const key = items.filter((r) =>
      /[?？]|请|截止|付款|会议|紧急|urgente|pago|reunión|mañana|deadline|please/i.test(
        r.body,
      ),
    );
    const highlights = new Set([...key.slice(-3), items.at(-1)]);
    for (const r of highlights)
      lines.push(`• ${r.sender}：${r.body.replace(/\s+/g, " ").slice(0, 180)}`);
  }
  return lines.join("\n");
}

export function generate(db, now = Date.now()) {
  let prev =
    db.prepare("SELECT max(slot) s FROM reports").get().s ??
    slotAt(db.prepare("SELECT start FROM meta").get().start);
  while (prev < slotAt(now)) {
    const end = prev + (new Date(prev).getUTCHours() === 13 ? 9 : 15) * 3600000;
    const rows = db
      .prepare(
        "SELECT * FROM messages WHERE received>=? AND received<? ORDER BY received",
      )
      .all(prev, end);
    const lima = (t) =>
      new Date(t - 18000000).toISOString().slice(0, 16).replace("T", " ");
    const body =
      `利马时间 ${lima(prev)} 至 ${lima(end)} · 本机收到的消息摘录\n` +
      summarize(rows);
    db.prepare("INSERT OR IGNORE INTO reports(slot,body) VALUES(?,?)").run(
      end,
      body,
    );
    prev = end;
  }
}
