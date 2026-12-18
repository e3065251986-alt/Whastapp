import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
const repo = "e3065251986-alt/Whastapp-messages";
function github(path, payload) {
  const args = ["api", "--hostname", "github.com", "repos/" + repo + path];
  if (payload) args.push("-X", "PUT", "--input", "-");
  return JSON.parse(
    execFileSync("gh", args, {
      input: JSON.stringify(payload),
      stdio: ["pipe", "pipe", "pipe"],
      timeout: 30000,
      maxBuffer: 4000000,
    }),
  );
}
export function upload(db, api = github) {
  for (const [table, key] of [
    ["reports", "slot"],
    ["messages", "id"],
  ]) {
    const rows = db
      .prepare(
        "SELECT * FROM " + table + " WHERE uploaded=0 ORDER BY rowid LIMIT 50",
      )
      .all();
    if (!rows.length) continue;
    const info = api("");
    if (
      info.private !== true ||
      info.full_name !== repo ||
      !info.permissions?.push
    )
      throw Error("private repository required");
    const data = JSON.stringify(rows.map(({ uploaded, ...rest }) => rest));
    const hash = createHash("sha256").update(data).digest("hex");
    const path =
      "/contents/" +
      table +
      "/" +
      rows[0][table === "reports" ? "slot" : "received"] +
      "-" +
      hash +
      ".json";
    const content = Buffer.from(data).toString("base64");
    try {
      api(path, { message: "Archive " + table, content });
    } catch {
      if (api(path).content?.replace(/\s/g, "") !== content)
        throw Error("archive failed");
    }
    const mark = db.prepare(
      "UPDATE " + table + " SET uploaded=1 WHERE " + key + "=?",
    );
    for (const row of rows) mark.run(row[key]);
  }
}
