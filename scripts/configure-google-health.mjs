import { setSecrets, linkedProject } from "./supabase.mjs";
import { readFileSync } from "node:fs";

if (process.argv.includes("--help")) {
  console.log("Usage: npm run health:configure\nUploads .google-health/connection.json as server-only secrets to the linked Supabase project. Does not deploy functions or schedule a job.");
} else {
  try {
    let connection;
    try {
      connection = JSON.parse(readFileSync(".google-health/connection.json", "utf8"));
    } catch {
      throw new Error("No Google Health connection found. Run npm run health:connect first.");
    }
    const values = {
      GOOGLE_HEALTH_CLIENT_ID: connection.client_id,
      GOOGLE_HEALTH_CLIENT_SECRET: connection.client_secret,
      GOOGLE_HEALTH_REFRESH_TOKEN: connection.refresh_token,
      GOOGLE_HEALTH_TIMEZONE: process.env.GOOGLE_HEALTH_TIMEZONE || process.env.DASHBOARD_TIMEZONE || "UTC"
    };
    if (Object.values(values).some((value) => typeof value !== "string" || !value)) throw new Error("Incomplete Google Health connection. Run health:connect again.");
    setSecrets(linkedProject(), values);
    console.log("Updated integration secrets in the linked project.");
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
