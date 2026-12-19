import { setSecrets, linkedProject } from "./supabase.mjs";
import { readFileSync } from "node:fs";

if (process.argv.includes("--help")) {
  console.log("Usage: npm run calendar:configure\nUploads .google-calendar/connection.json as server-only secrets to the linked Supabase project. Does not deploy functions or schedule a job.");
} else {
  try {
    let connection;
    try {
      connection = JSON.parse(readFileSync(".google-calendar/connection.json", "utf8"));
    } catch {
      throw new Error("No Google Calendar connection found. Run npm run calendar:connect first.");
    }
    const values = {
      GOOGLE_CALENDAR_CLIENT_ID: connection.client_id,
      GOOGLE_CALENDAR_CLIENT_SECRET: connection.client_secret,
      GOOGLE_CALENDAR_REFRESH_TOKEN: connection.refresh_token,
      GOOGLE_CALENDAR_ID: "primary"
    };
    if (Object.values(values).some((value) => typeof value !== "string" || !value)) throw new Error("Incomplete Google Calendar connection. Run calendar:connect again.");
    setSecrets(linkedProject(), values);
    console.log("Updated integration secrets in the linked project.");
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
