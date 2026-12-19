import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

export function linkedProject() {
  let ref;
  try {
    ref = readFileSync("supabase/.temp/project-ref", "utf8").trim();
  } catch {
    throw new Error("Run npx supabase link --project-ref <your-project-ref> first.");
  }
  if (!/^[a-z0-9]{20}$/.test(ref)) throw new Error("Invalid Supabase project reference.");
  return ref;
}

export function cli(ref, args, { privateOutput = false } = {}) {
  if (ref !== linkedProject()) throw new Error("The linked Supabase project changed.");
  try {
    return execFileSync("npx", ["-y", "supabase@3", ...args, "--remote=" + ref, "--yes"], {
      encoding: "utf8", stdio: privateOutput ? "pipe" : "inherit"
    });
  } catch {
    throw new Error(`Supabase ${args.slice(0, 2).join(" ")} failed for ${ref}. Check login and project access.`);
  }
}

// Keep secrets and order summaries out of process arguments, logs and source control.
function withPrivateFile(name, text, fn) {
  const dir = mkdtempSync(join(tmpdir(), "dashboard-"));
  try {
    const file = join(dir, name);
    writeFileSync(file, text, { mode: 0o600 });
    return fn(file);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

export function runSql(ref, sql) {
  withPrivateFile("query.sql", sql, file =>
    cli(ref, ["db", "query", "--file", file], { privateOutput: true }));
}

export function setSecrets(ref, values) {
  const lines = Object.entries(values).map(([key, value]) => {
    if (!/^[A-Z][A-Z0-9_]+$/.test(key) || typeof value !== "string" || !value || /[\r\n]/.test(value)) {
      throw new Error("Invalid or empty secret.");
    }
    return key + "=" + JSON.stringify(value);
  });
  if (lines.length) withPrivateFile("secrets.env", lines.join("\n") + "\n", file =>
    cli(ref, ["secrets", "set", "--env-file", file], { privateOutput: true }));
}

export function credentialPath(ref) {
  return `.dashboard/${ref}.env`;
}

export function credentials(ref) {
  const text = readFileSync(credentialPath(ref), "utf8");
  const values = {};
  for (const line of text.trim().split(/\r?\n/)) {
    const match = /^([A-Z_]+)=([a-f0-9]{64})$/.exec(line);
    if (!match) throw new Error("Invalid generated credential file.");
    values[match[1]] = match[2];
  }
  return values;
}
