#!/usr/bin/env node
// stand-in tailscale: one Serve config per account, like the real profiles
const FS = require("node:fs"), D = process.env.TS_DIR || "/home/user/ts", a = process.argv.slice(2);
// next-<publish|routes|status|off>: switch to the account in that file right before that command, once
const kind = a[0] === "status" ? "status" : a[1] === "status" ? "routes" : a.at(-1) === "off" ? "off" : "publish", next = `${D}/next-${kind}`;
if (FS.existsSync(next)) FS.renameSync(next, `${D}/active`);
if (kind === "status" && FS.existsSync(`${D}/fail-after-publish`) && FS.existsSync(`${D}/published`)) { FS.renameSync(`${D}/fail-after-publish`, `${D}/failed-once`); process.exit(1); }
if (kind === "publish") FS.writeFileSync(`${D}/published`, "");
const active = FS.readFileSync(`${D}/active`, "utf8").trim();
const name = `desktop.${active}`, f = `${D}/serve-${active}.json`;
const cfg = FS.existsSync(f) ? JSON.parse(FS.readFileSync(f, "utf8")) : {};
if (a[0] !== "status" && a[1] !== "status") FS.appendFileSync(`${D}/log`, `${new Date().toISOString().slice(11, 19)} ${active}: ${a.join(" ")}\n`);
if (a[0] === "status") console.log(JSON.stringify({ BackendState: "Running", Self: { DNSName: `${name}.`, TailscaleIPs: [active.startsWith("home") ? "100.90.1.2" : "100.91.1.2"], CapMap: { https: null } } }));
else if (a[0] === "serve" && a[1] === "status") console.log(JSON.stringify(cfg));
else if (a[0] === "serve") {
  const port = a.find((x) => x.startsWith("--https=")).slice(8);
  if (a.at(-1) === "off") FS.rmSync(f, { force: true });
  else FS.writeFileSync(f, JSON.stringify({ TCP: { [port]: { HTTPS: true } }, Web: { [`${name}:${port}`]: { Handlers: { "/": { Proxy: a.at(-1) } } } } }));
} else if (a[0] === "debug") console.log("{}");
if (kind === "publish" && FS.existsSync(`${D}/after-publish`)) FS.renameSync(`${D}/after-publish`, `${D}/active`);
