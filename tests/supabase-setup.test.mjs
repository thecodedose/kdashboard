import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, mkdirSync, readFileSync, rmSync, statSync, unlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

test("bootstrap scopes secrets to a link, preserves them on rerun and never prints them", t => {
  const cwd = mkdtempSync(join(tmpdir(), "dashboard-setup-"));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const ref = "a".repeat(20);
  const file = join(cwd, ".dashboard", ref + ".env");
  const temp = join(cwd, "supabase", ".temp");
  mkdirSync(temp, { recursive: true });
  // A local CLI stand-in records names and flags only. No hosted project is involved.
  writeFileSync(join(cwd, "npx"), `#!/usr/bin/env node
const fs = require("node:fs");
const args = process.argv.slice(2);
if (!args.includes("--remote=${ref}")) process.exit(1);
if (args.includes("list")) console.log(fs.existsSync("names") ? fs.readFileSync("names","utf8") : "[]");
if (args.includes("--env-file")) {
  if (fs.existsSync("names")) process.exit(2);
  const file = args[args.indexOf("--env-file") + 1];
  if (fs.statSync(file).mode & 0o077) process.exit(3);
  const keys = fs.readFileSync(file, "utf8").trim().split("\\n").map(line => ({ name: line.split("=")[0] }));
  fs.writeFileSync("names", JSON.stringify(keys));
  fs.writeFileSync("last-file", file);
}
fs.appendFileSync("commands", args.join(" ") + "\\n");
`, { mode: 0o700 });
  const run = () => execFileSync(process.execPath, [resolve("scripts/bootstrap-supabase-kit.mjs")], {
    cwd, encoding: "utf8", stdio: "pipe",
    env: { PATH: cwd + ":" + process.env.PATH, HOME: cwd, TMPDIR: cwd }
  });
  assert.throws(run, /npx supabase link/);
  assert.equal(existsSync(join(cwd, "commands")), false);
  writeFileSync(join(temp, "project-ref"), ref);
  const first = run();
  const saved = readFileSync(file, "utf8");
  const values = saved.trim().split("\n").map(line => line.split("=")[1]);
  assert.equal(new Set(values).size, 4);
  assert.equal(statSync(file).mode & 0o077, 0);
  assert.equal(existsSync(readFileSync(join(cwd, "last-file"), "utf8")), false);
  const second = run();
  assert.equal(readFileSync(file, "utf8"), saved);
  const commands = readFileSync(join(cwd, "commands"), "utf8");
  assert.match(commands, /db push/);
  assert.match(commands, /functions deploy --use-api/);
  assert.doesNotMatch(commands, /db query/);
  for (const value of values) {
    assert.match(value, /^[a-f0-9]{64}$/);
    assert.equal((commands + first + second).includes(value), false);
  }
  unlinkSync(file);
  assert.throws(run, /already has credentials/);
  assert.equal(existsSync(file), false);
});
