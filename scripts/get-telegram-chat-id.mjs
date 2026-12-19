const args = new Map();
for (let index = 2; index < process.argv.length; index += 2) {
  args.set(process.argv[index], process.argv[index + 1]);
}

const botToken = args.get("--bot-token") || process.env.TELEGRAM_BOT_TOKEN;

if (!botToken) {
  console.error("Usage: npm run telegram:chat-id -- --bot-token <token>");
  process.exit(1);
}

try {
  const result = await fetch(`https://api.telegram.org/bot${botToken}/getUpdates`, {
    signal: AbortSignal.timeout(15000)
  });
  const data = await result.json();
  if (!result.ok || !data.ok) throw new Error();
  const chats = new Set();
  for (const update of data.result || []) {
    const chat = (update.message || update.edited_message)?.chat;
    if (chat?.id) chats.add(chat.id);
  }
  if (!chats.size) console.log("Send your bot a message, then try again.");
  for (const id of chats) console.log(`chat_id=${id}`);
} catch {
  console.error("Could not read Telegram updates. Check your token and whether a webhook is already registered.");
  process.exitCode = 1;
}
