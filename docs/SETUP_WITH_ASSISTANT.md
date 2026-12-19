# Setup With A Coding Assistant

Use this guide if you want ChatGPT, Codex, Cursor, Claude Code, or another
coding assistant to help set up your private Kindle Dashboard instance.

The assistant can run repo commands, edit config files, and check logs. You
should still keep control of secrets: paste tokens only into terminal commands
or local `.env` files that are ignored by Git.

## What To Prepare First

- A local clone of this repo.
- Node.js 20.12+ and npm.
- A Supabase account.
- A Telegram bot token from BotFather.
- A jailbroken Kindle with KUAL installed.
- Optional: Zig or an ARM Kindle cross compiler for building the native package.

## Assistant prompt for backend setup

```text
Follow docs/INSTALL_FOR_USERS.md. Help me link my own empty Supabase project
with npx supabase@3 link. Show the linked reference and check the destination
before deploying. Run npm ci, npm run check and npm run kit:backend. Skip
samples unless I request them. Keep generated tokens in the private .dashboard
directory. Never print credentials or copy private files into the repository.
```

## Assistant prompt for Telegram

```text
Help me configure my own Telegram bot. I will set TELEGRAM_BOT_TOKEN and
TELEGRAM_ALLOWED_CHAT_ID in the local environment. Use npm run telegram:chat-id
before webhook setup if needed. Check the linked Supabase project before
running npm run telegram:configure. Do not print tokens or message contents.
```

## Assistant prompt for Kindle config

```text
Build my local config.sh from config.sh.example. Derive the three URLs from
the linked Supabase project. Read only DASHBOARD_READ_TOKEN and
DASHBOARD_TOGGLE_TOKEN from .dashboard/<project-ref>.env for the device.
Preserve my existing hardware settings. Leave the tracked example generic.
```

The generated config should look like:

```sh
DASHBOARD_DATA_URL="https://your-project.supabase.co/functions/v1/kindle-dashboard-data"
DASHBOARD_EVENTS_URL="https://your-project.supabase.co/functions/v1/kindle-dashboard-events"
DASHBOARD_TOGGLE_URL="https://your-project.supabase.co/functions/v1/kindle-dashboard-toggle"
DASHBOARD_READ_TOKEN="replace-with-your-generated-read-token"
DASHBOARD_TOGGLE_TOKEN="replace-with-your-generated-toggle-token"
INTERVAL="3600"
DASHBOARD_KEEP_AWAKE="1"
DASHBOARD_SLEEP_WINDOW="off"
INVERT_IMAGES="0"
```

## Assistant Prompt: Build The KUAL Package

Before packaging, ask the assistant to run:

```text
Run npm run native:check and tell me whether the native render check passes.
```

If Zig is installed:

```text
Build the Kindle KUAL package with make -C kindle/native extension-zig. If Zig
is not on PATH, ask me for the Zig path. After the build, tell me where
kindle-dashboard-kual.tar.gz was written and remind me to keep config.sh local.
If installing to a mounted Kindle, set all three endpoint URLs and
both dashboard tokens before running npm run native:install.
```

If an ARM Kindle compiler is installed:

```text
Build the Kindle KUAL package with make -C kindle/native extension. If the
cross compiler is missing, ask me for KINDLE_CXX or suggest the Zig build path.
```

## Assistant Prompt: Health Sync Companion

Use this if you want Apple Health summaries synced from iPhone:

```text
Help me set up the optional iOS Health Sync companion. Follow
docs/INSTALL_FOR_USERS.md. Confirm the health migration/function/secret are
present without printing secret values, create
ios/HealthSyncCompanion/Config/LocalConfig.xcconfig from the example if needed,
and help me set SUPABASE_HEALTH_SYNC_URL plus HEALTH_SYNC_TOKEN locally. Do not
commit LocalConfig.xcconfig.
```

## Assistant Prompt: Verify

Use this after deployment and Kindle install:

```text
Verify my setup without exposing secrets. Check that npm run check passes.
Check the data endpoint with curl and confirm it returns ok:true JSON. If my
Kindle is mounted, inspect /Volumes/Kindle/extensions/kindle-dashboard/config.sh
for required keys without printing secret values, and inspect the dashboard logs
under /Volumes/Kindle/documents. Do not modify unrelated Kindle files.
```

Useful checks:

```sh
npm run check
curl -sS -H "X-Dashboard-Read-Token: <read-token>" https://your-project.supabase.co/functions/v1/kindle-dashboard-data
curl -N -H "X-Dashboard-Read-Token: <read-token>" https://your-project.supabase.co/functions/v1/kindle-dashboard-events
```

## Human-Only Steps

Do these yourself or explicitly supervise them:

- Creating the Telegram bot in BotFather.
- Signing in to Supabase.
- Entering Telegram bot tokens.
- Copying files onto a Kindle if you are not comfortable with the assistant
  writing to mounted devices.
- Enabling optional boot autostart on Kindle.

## Troubleshooting With An Assistant

If the dashboard is blank or stale, ask:

```text
Please debug my Kindle Dashboard setup. Start by checking the deployed data
endpoint, then the KUAL config.sh URLs, then Kindle logs. Check the read token on
both the data and event endpoints under /functions/v1/.
```

If Telegram commands do nothing, ask:

```text
Please debug Telegram for this kit. Check the webhook URL, webhook secret,
TELEGRAM_ALLOWED_CHAT_ID, and recent function behavior. Do not reveal full
tokens in the output.
```

If the KUAL menu opens but nothing renders, ask:

```text
Please inspect the Kindle-side install. Check that the native binary exists,
the shell scripts are executable, config.sh exists, and logs under
/mnt/us/documents or /Volumes/Kindle/documents show the failing command.
```

## Optional feature setup

Follow the integration guides linked from `docs/INSTALL_FOR_USERS.md` for
Google Health, Calendar, notes, vacuum, Spotify and order summaries. Use only the
owner's accounts and backend. Do not copy another installation's OAuth files,
project IDs, speaker address, device identity, personal artwork or cached data.
No automation or external account is preconfigured by this checkout.
