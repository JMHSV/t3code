import http from 'node:http'; import fs from 'node:fs';
const log = (o) => fs.appendFileSync(process.env.E2E_DIR + '/api.log', JSON.stringify(o) + '\n');
const textOf = (c) => typeof c === 'string' ? c : (c ?? []).map(b => b.type === 'text' ? b.text : '').join('\n');
http.createServer((req, res) => {
  let raw = ''; req.on('data', c => raw += c); req.on('end', async () => {
    if (!req.url.startsWith('/v1/messages') || req.url.includes('count_tokens')) { res.setHeader('content-type', 'application/json'); return res.end(JSON.stringify(req.url.includes('count_tokens') ? {input_tokens: 10} : {data: []})); }
    const body = JSON.parse(raw || '{}'); const msgs = body.messages ?? []; const last = msgs.at(-1);
    const isResult = Array.isArray(last?.content) && last.content.some(b => b.type === 'tool_result');
    const call = isResult ? null : [...textOf(msgs.filter(m => m.role === "user").at(-1)?.content).matchAll(/CALL (\w+) (\{.*\}) END/g)].at(-1);
    const tool = call && (body.tools ?? []).find(t => t.name === call[1] || t.name.endsWith('__' + call[1]));
    log({model: body.model, effort: body.output_config?.effort, tools: (body.tools ?? []).length, call: call?.[1], found: tool?.name, result: isResult ? JSON.stringify(last.content).slice(0, 900) : undefined});
    const block = tool ? {type: 'tool_use', id: 'toolu_' + Math.random().toString(36).slice(2), name: tool.name, input: {}} : {type: 'text', text: ''};
    const delta = tool ? {type: 'input_json_delta', partial_json: call[2]} : {type: 'text_delta', text: isResult ? 'Done.' : 'Ready.'};
    const stop = tool ? 'tool_use' : 'end_turn';
    const usage = {input_tokens: 10, output_tokens: 5, cache_creation_input_tokens: 0, cache_read_input_tokens: 0};
    const message = {id: 'msg_' + Date.now(), type: 'message', role: 'assistant', model: body.model, content: [], stop_reason: null, stop_sequence: null, usage};
    if (!body.stream) { res.setHeader('content-type', 'application/json'); return res.end(JSON.stringify({...message, content: [tool ? {...block, input: JSON.parse(call[2])} : {type: 'text', text: 'Ready.'}], stop_reason: stop})); }
    if (!isResult && /LONG TURN/.test(textOf(msgs.filter(m => m.role === 'user').at(-1)?.content)) && (body.tools ?? []).length > 3) await new Promise(r => setTimeout(r, 16000));
    res.setHeader('content-type', 'text/event-stream');
    const send = (type, o) => res.write(`event: ${type}\ndata: ${JSON.stringify({type, ...o})}\n\n`);
    send('message_start', {message}); send('content_block_start', {index: 0, content_block: block}); send('content_block_delta', {index: 0, delta}); send('content_block_stop', {index: 0});
    send('message_delta', {delta: {stop_reason: stop, stop_sequence: null}, usage}); send('message_stop', {}); res.end();
  });
}).listen(8899, '127.0.0.1');
