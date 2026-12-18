import { DatabaseSync } from "node:sqlite";
import { fileURLToPath } from "node:url";
import { existsSync } from "node:fs";
const file = fileURLToPath(new URL(".state/messages.sqlite", import.meta.url));
const rows = existsSync(file)
  ? new DatabaseSync(file, { readOnly: true })
      .prepare("SELECT body FROM reports ORDER BY slot DESC LIMIT 2")
      .all()
  : [];
console.log(rows.map((r) => r.body).join("\n\n") || "暂无时段报告");
