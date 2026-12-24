// @ts-nocheck -- throwaway: stand-in tailscale with one Serve configuration per account
import * as CP from "node:child_process"; import * as FS from "node:fs"; import * as P from "node:path"; import { it } from "vite-plus/test"; import { out, sleep } from "./e2eSrv.ts"; import * as D from "./e2eDesk.ts";
const H = import.meta.dirname, [side, list] = D.LABEL.split("@"), sudo = (...a) => { const r = CP.spawnSync("sudo", ["-n", ...a], { encoding: "utf8" }); if (r.status) throw new Error(`sudo ${a[0]}: ${r.stderr}`); };
it("tailnet switch", async () => { D.os(); const cases = list.split(","), B = D.tmp("ts"), env = D.cleanEnv(); FS.chmodSync(B, 0o755);
  FS.writeFileSync(P.join(B, "tailscale"), `#!${process.execPath}\n` + FS.readFileSync(P.join(H, "e2eTailscale.cjs"), "utf8").replace(/^#!.*\n/, ""), { mode: 0o755 }); sudo("mkdir", "-p", "/usr/local/bin"); sudo("cp", P.join(B, "tailscale"), "/usr/local/bin/tailscale");
  const names = cases.flatMap((c) => ["home", "work"].map((n) => `desktop.${n}-${c}.ts.net`)); const s = CP.spawnSync("openssl", ["req", "-x509", "-newkey", "rsa:2048", "-nodes", "-keyout", "k.pem", "-out", "c.pem", "-days", "30", "-subj", "/CN=rig", "-addext", "subjectAltName=" + names.map((n) => "DNS:" + n).join(",")], { cwd: B, encoding: "utf8" }); if (s.status) throw new Error(s.stderr);
  sudo("ifconfig", "lo0", "alias", "127.0.0.2"); FS.writeFileSync(P.join(B, "hosts"), FS.readFileSync("/etc/hosts", "utf8") + "\n" + names.map((n) => `127.0.0.2 ${n}`).join("\n") + "\n"); sudo("cp", P.join(B, "hosts"), "/etc/hosts");
  const front = CP.spawn("sudo", ["-n", process.execPath, P.join(H, "e2eFront.cjs"), B], { stdio: "inherit" }); await sleep(1500); out(`front running ${front.exitCode === null}`);
  FS.mkdirSync(P.join(B, "try")); FS.writeFileSync(P.join(B, "try", "active"), "home.ts.net"); const t = Date.now(), v = CP.spawnSync("tailscale", ["status", "--json"], { encoding: "utf8", env: { ...env, TS_DIR: P.join(B, "try") } }); out(`stand-in ${v.stdout.trim().slice(0, 160)} ${Date.now() - t} ms`);
  if (cases.some((c) => c !== "serve")) D.build(side);
  const run = (c) => new Promise((x) => CP.spawn(process.execPath, [P.join(H, "e2eWalk.ts")], { stdio: "inherit", env: { ...env, E2E_SIDE: side, E2E_CASE: c, TS_BASE: B } }).on("exit", (code) => { out(`${side} ${c} exit ${code}`); x(); }));
  await Promise.all([cases.includes("serve") ? run("serve") : null, (async () => { for (const c of cases.filter((c) => c !== "serve")) await run(c); })()]); sudo("pkill", "-f", "e2eFront.cjs");
}, 1_500_000);
