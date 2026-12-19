import { credentials, linkedProject, setSecrets } from "./supabase.mjs";

const args = new Map();
for (let i = 2; i < process.argv.length; i += 2) args.set(process.argv[i], process.argv[i + 1]);
const botToken = args.get("--bot-token") || process.env.TELEGRAM_BOT_TOKEN;
const chatId = args.get("--chat-id") || process.env.TELEGRAM_ALLOWED_CHAT_ID;
if (!botToken || !chatId || args.has("--help")) {
  console.log("Set TELEGRAM_BOT_TOKEN and TELEGRAM_ALLOWED_CHAT_ID, then run npm run telegram:configure.");
  process.exit(args.has("--help") ? 0 : 1);
}

const ref = linkedProject();
const base = `https://${ref}.supabase.co`;
const webhook = base + "/functions/v1/telegram-webhook";
const supplied = args.get("--webhook-url") || process.env.TELEGRAM_WEBHOOK_URL;
if ((supplied && supplied !== webhook) || (args.has("--base-url") && args.get("--base-url") !== base)) {
  throw new Error("Webhook destination does not match the linked project.");
}
const secret = process.env.TELEGRAM_WEBHOOK_SECRET || credentials(ref).TELEGRAM_WEBHOOK_SECRET;
if (!secret || !/^[A-Za-z0-9_-]{1,256}$/.test(secret)) throw new Error("Invalid Telegram webhook secret.");
setSecrets(ref, {
  TELEGRAM_BOT_TOKEN: botToken,
  TELEGRAM_ALLOWED_CHAT_ID: chatId,
  TELEGRAM_WEBHOOK_SECRET: secret
});
try {
  const response = await fetch(`https://api.telegram.org/bot${botToken}/setWebhook`, {
    method: "POST", body: new URLSearchParams({ url: webhook, secret_token: secret }),
    signal: AbortSignal.timeout(15000)
  });
  if (!response.ok || !(await response.json()).ok) throw new Error();
  console.log("Telegram webhook registered for the linked project.");
} catch {
  console.error("Telegram registration failed. Check the bot token and deployed webhook.");
  process.exitCode = 1;
}
