import { dashboard } from "./windows.js";
import { fileURLToPath } from "node:url";
import makeSocket, {
  useMultiFileAuthState,
  DisconnectReason,
} from "@whiskeysockets/baileys";
import { HttpsProxyAgent } from "https-proxy-agent";
import qr from "qrcode-terminal";
import { open, ingest, generate } from "./store.js";
import { upload } from "./sync.js";
process.chdir(fileURLToPath(new URL(".", import.meta.url)));
process.umask(0o077);
const db = open();
const page = process.argv.includes("--desktop") ? dashboard() : null;
const proxy = process.env.HTTPS_PROXY || process.env.https_proxy;
async function connect() {
  const { state, saveCreds } = await useMultiFileAuthState(".state/auth");
  const sock = makeSocket({
    auth: state,
    agent: proxy ? new HttpsProxyAgent(proxy) : undefined,
    markOnlineOnConnect: false,
    syncFullHistory: false,
    shouldSyncHistoryMessage: () => false,
  });
  sock.ev.on("creds.update", saveCreds);
  sock.ev.on("messages.upsert", ({ messages }) => {
    for (const m of messages) ingest(db, m);
  });
  sock.ev.on(
    "connection.update",
    ({ connection, qr: code, lastDisconnect }) => {
      page?.update(code, connection);
      if (!page && code && process.stdout.isTTY)
        qr.generate(code, { small: true });
      if (connection === "open") console.log("WhatsApp connected");
      if (connection === "close") {
        const status = lastDisconnect?.error?.output?.statusCode;
        if (status === DisconnectReason.loggedOut) process.exit(1);
        console.error("Disconnected", status);
        setTimeout(connect, 10000);
      }
    },
  );
}
function tick() {
  generate(db);
  try {
    upload(db);
  } catch {
    console.error("Archive pending: check private repository and gh access");
  }
}
tick();
setInterval(tick, 60000);
await connect();
