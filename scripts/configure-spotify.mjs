import { setSecrets, linkedProject } from "./supabase.mjs";
import { readFileSync } from "node:fs";

if (process.argv.includes("--help")) {
  console.log("Usage: npm run music:configure\nUploads .spotify/connection.json as server-only secrets to the linked Supabase project. Does not deploy functions or schedule a job.");
} else {
  try {
    let connection;
    try {
      connection = JSON.parse(readFileSync(".spotify/connection.json", "utf8"));
    } catch {
      throw new Error("No Spotify connection found. Run npm run music:connect first.");
    }
    const values = {
      SPOTIFY_CLIENT_ID: connection.client_id,
      SPOTIFY_CLIENT_SECRET: connection.client_secret,
      SPOTIFY_REFRESH_TOKEN: connection.refresh_token
    };
    if (Object.values(values).some((value) => typeof value !== "string" || !value)) throw new Error("Incomplete Spotify connection. Run music:connect again.");
    setSecrets(linkedProject(), values);
    console.log("Updated integration secrets in the linked project.");
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
