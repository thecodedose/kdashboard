import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
import { cli, credentialPath, credentials, linkedProject, runSql, setSecrets } from "./supabase.mjs";

const flags = new Set(process.argv.slice(2));
if (flags.has("--help")) {
  console.log(`Usage: npm run kit:backend -- [--with-sample-data] [--skip-secrets] [--skip-deploy]

Link a dedicated Supabase project first. Applies schema migrations, generates
project-specific credentials in .dashboard/ and deploys Edge Functions.
Sample recipes are opt-in. No external accounts are connected.`);
  process.exit(0);
}

function ensureSecrets(ref) {
  const result = JSON.parse(cli(ref, ["secrets", "list", "-o", "json"], { privateOutput: true }));
  const rows = Array.isArray(result) ? result : result.secrets;
  if (!Array.isArray(rows) || rows.some(row => !row.name)) throw new Error("Cannot verify existing secret names.");
  const remote = new Set(rows.map(row => row.name));
  const keys = ["DASHBOARD_READ_TOKEN", "DASHBOARD_TOGGLE_TOKEN", "HEALTH_SYNC_TOKEN", "TELEGRAM_WEBHOOK_SECRET"];
  const file = credentialPath(ref);
  if (!existsSync(file)) {
    if (keys.some(key => remote.has(key))) {
      throw new Error("This project already has credentials. Restore its .dashboard file or use --skip-secrets to keep existing secrets.");
    }
    mkdirSync(".dashboard", { recursive: true, mode: 0o700 });
    const text = keys.map(key => key + "=" + randomBytes(32).toString("hex")).join("\n");
    writeFileSync(file, text + "\n", { mode: 0o600, flag: "wx" });
  }
  const values = credentials(ref);
  if (keys.some(key => !values[key])) throw new Error("Incomplete generated credential file.");
  const missing = Object.fromEntries(keys.filter(key => !remote.has(key)).map(key => [key, values[key]]));
  if (process.env.DASHBOARD_TIMEZONE) {
    new Intl.DateTimeFormat("en", { timeZone: process.env.DASHBOARD_TIMEZONE });
    missing.DASHBOARD_TIMEZONE = process.env.DASHBOARD_TIMEZONE;
  }
  setSecrets(ref, missing);
  console.log(`Keep ${file} private. Copy only the two DASHBOARD tokens to your Kindle.`);
}

const ref = linkedProject();
console.log(`Setting up the linked Supabase project ${ref}`);
if (!flags.has("--skip-secrets")) ensureSecrets(ref);
cli(ref, ["db", "push"]);
if (flags.has("--with-sample-data")) {
  const samples = readdirSync("supabase/samples").filter(name => name.endsWith(".sql")).sort();
  const sql = samples.map(name => readFileSync("supabase/samples/" + name, "utf8")).join("\n");
  runSql(ref, "BEGIN;\n" + sql + "\nCOMMIT;");
}
if (!flags.has("--skip-deploy")) cli(ref, ["functions", "deploy", "--use-api"]);
console.log(`Function base URL: https://${ref}.supabase.co/functions/v1/`);
