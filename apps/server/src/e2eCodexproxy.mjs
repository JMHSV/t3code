#!@NODE@
// passes stdio through to the real codex cli, logs requests, drops replies named in ctl.json
import { spawn } from "node:child_process";
import fs from "node:fs";
import readline from "node:readline";
const REAL = "@REAL@";
const args = process.argv.slice(2);
const log = (o) => fs.appendFileSync("@DIR@/requests.jsonl", JSON.stringify({ at: new Date().toISOString(), pid: process.pid, ...o }) + "\n");
const child = spawn(REAL, args, { stdio: ["pipe", "pipe", "inherit"] });
child.on("exit", (code) => process.exit(code ?? 1));
for (const s of ["SIGTERM", "SIGINT"]) process.on(s, () => child.kill(s));
if (!args.includes("app-server")) {
  child.stdout.pipe(process.stdout);
  process.stdin.pipe(child.stdin);
} else {
  const pending = new Map();
  readline.createInterface({ input: process.stdin }).on("line", (line) => {
    try {
      const m = JSON.parse(line);
      if (m.method && m.id !== undefined) {
        const hold = JSON.parse(fs.readFileSync("@DIR@/ctl.json", "utf8")).hold ?? [];
        pending.set(m.id, { method: m.method, held: hold.includes(m.method) });
        log({ dir: "request", method: m.method, held: hold.includes(m.method) });
      }
    } catch {}
    child.stdin.write(line + "\n");
  }).on("close", () => child.stdin.end());
  readline.createInterface({ input: child.stdout }).on("line", (line) => {
    try {
      const m = JSON.parse(line);
      const p = m.method === undefined ? pending.get(m.id) : undefined;
      if (p) {
        log({ dir: "reply", method: p.method, held: p.held, email: m.result?.account?.email, error: m.error?.message, models: m.result?.data && p.method === "model/list" ? m.result.data.length : undefined });
        if (p.held) return;
      }
    } catch {}
    process.stdout.write(line + "\n");
  });
}
