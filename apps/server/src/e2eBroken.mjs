import readline from "node:readline";
const send = (m) => process.stdout.write(JSON.stringify({ jsonrpc: "2.0", ...m }) + "\n");
readline.createInterface({ input: process.stdin }).on("line", (line) => { let m; try { m = JSON.parse(line); } catch { return; }
  if (m.method === "initialize") send({ id: m.id, result: { protocolVersion: 1, agentCapabilities: { loadSession: false }, authMethods: [], agentInfo: { name: "sim", version: "0.0.1" } } });
  else if (m.method === "session/new") process.env.T3CODE_THREAD_ID ? send({ id: m.id, error: { code: -32000, message: "Agent could not start" } }) : send({ id: m.id, result: { sessionId: `s-${Date.now()}` } });
  else if (m.id !== undefined) send({ id: m.id, error: { code: -32601, message: "Method not found" } }); });
