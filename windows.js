import { createServer } from "node:http";
import { randomBytes } from "node:crypto";
import { execFile } from "node:child_process";
import QR from "qrcode-terminal/vendor/QRCode/index.js";
import { open } from "./store.js";

export function dashboard() {
  const key = "/" + randomBytes(24).toString("hex");
  const db = open();
  let body = "正在连接 WhatsApp…",
    online = false;
  const server = createServer((req, res) => {
    if (
      req.headers.host !== "127.0.0.1:18791" ||
      req.url !== key ||
      req.method !== "GET"
    ) {
      res.writeHead(404);
      return res.end();
    }
    res.writeHead(200, {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
      "Referrer-Policy": "no-referrer",
      "Content-Security-Policy":
        "default-src 'none'; frame-ancestors 'none'; style-src 'unsafe-inline'",
    });
    const report = online
      ? db.prepare("SELECT body FROM reports ORDER BY slot DESC LIMIT 1").get()
          ?.body
      : "";
    const safe =
      report
        ?.replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;") || "";
    res.end(
      `<!doctype html><meta charset=utf-8><meta http-equiv=refresh content=${online ? 60 : 5}><title>WhatsApp 文字归档</title><style>body{font:18px system-ui;text-align:center;background:#f1f8f6;color:#16463c}pre{white-space:pre-wrap;text-align:left;max-width:720px;margin:auto}</style><h2>WhatsApp 文字归档</h2>${body}<p>请保持启动窗口运行。登录后会在本机保存新收到的个人和群聊文字。</p><p>利马时间 08:00 和 17:00 生成摘录。仅当 GitHub CLI 已获指定私有仓库写权限时才会上传。</p><pre>${safe}</pre>`,
    );
  });
  server.on("error", () => {
    console.error("启动失败，请检查是否已有窗口运行。");
    process.exit(1);
  });
  server.listen(18791, "127.0.0.1", () => {
    if (process.platform === "win32")
      execFile(
        "rundll32.exe",
        ["url.dll,FileProtocolHandler", "http://127.0.0.1:18791" + key],
        (err) => {
          if (err) console.error("浏览器打开失败");
        },
      );
  });
  return {
    server,
    key,
    update(code, status) {
      if (status === "open") {
        online = true;
        body = "已连接，等待新消息。";
      }
      if (status === "close") {
        online = false;
        body = "正在重新连接…";
      }
      if (!code) return;
      const q = new QR(-1, 1);
      q.addData(code);
      q.make();
      const n = q.getModuleCount();
      let path = "";
      for (let i = 0; i < n; i++)
        for (let j = 0; j < n; j++)
          if (q.isDark(i, j)) path += "M" + j + " " + i + "h1v1h-1z";
      body = `<p>手机 WhatsApp → 已关联设备 → 关联设备，扫描下方二维码。不要分享二维码。</p><svg width="440" height="440" viewBox="-4 -4 ${n + 8} ${n + 8}" shape-rendering="crispEdges"><rect x="-4" y="-4" width="100%" height="100%" fill="white"/><path d="${path}"/></svg>`;
    },
  };
}
