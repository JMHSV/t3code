// answers https for the active account of each case, by its Serve config
const H = require("node:https"), N = require("node:http"), FS = require("node:fs"), D = process.argv[2];
H.createServer({ key: FS.readFileSync(`${D}/k.pem`), cert: FS.readFileSync(`${D}/c.pem`) }, (q, s) => {
  const h = (q.headers.host || "").replace(/:\d+$/, ""), d = `${D}/${h.split(".")[1]?.split("-")[1]}`;
  if (!FS.existsSync(`${d}/active`)) return q.socket.destroy();
  const act = FS.readFileSync(`${d}/active`, "utf8").trim(), f = `${d}/serve-${act}.json`;
  if (h !== `desktop.${act}` || !FS.existsSync(f)) return q.socket.destroy();
  const t = new URL(Object.values(JSON.parse(FS.readFileSync(f, "utf8")).Web)[0].Handlers["/"].Proxy);
  q.pipe(N.request({ host: t.hostname, port: t.port, path: q.url, method: q.method, headers: q.headers }, (r) => { s.writeHead(r.statusCode, r.headers); r.pipe(s); }).on("error", () => s.destroy()));
}).listen(443, "127.0.0.2");
