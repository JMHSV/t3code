// Loopback chat-completions endpoint. Agent requests carry tools; title requests do not.
import fs from 'node:fs'; import http from 'node:http';
const LOG=process.env.LOOP_LOG;
const WORDS=['BLUEBERRY','ORANGE','NECTARINE','What did I ask','handoff'];
const txt=c=>typeof c==='string'?c:Array.isArray(c)?c.map(p=>p.text??'').join('\n'):'';
http.createServer((req,res)=>{let b='';req.on('data',c=>b+=c);req.on('end',()=>{
  if(req.method==='GET'){res.writeHead(200,{'content-type':'application/json'});return res.end(JSON.stringify({object:'list',data:[{id:'a',object:'model'},{id:'b',object:'model'}]}));}
  let j={};try{j=JSON.parse(b)}catch{}
  const msgs=j.messages??j.input??[]; const users=msgs.filter(m=>m.role==='user').map(m=>txt(m.content));
  const last=users.at(-1)??''; const agent=(j.tools?.length??0)>0; const all=msgs.filter(m=>m.role!=='system'&&m.role!=='developer').map(m=>txt(m.content)).join('\n');
  const count=Object.fromEntries(WORDS.map(w=>[w,all.split(w).length-1]));
  const hold=agent&&/HOLD|What did I ask/.test(last.slice(-200));
  fs.appendFileSync(LOG,JSON.stringify({at:Date.now(),url:req.url,agent,model:j.model,effort:j.reasoning_effort??j.reasoning?.effort??null,hold,count,last:last.slice(-160),users})+'\n');
  res.writeHead(200,{'content-type':'text/event-stream'});
  const send=o=>res.write('data: '+JSON.stringify({id:'c1',object:'chat.completion.chunk',created:1,model:j.model,...o})+'\n\n');
  send({choices:[{index:0,delta:{role:'assistant',content:''},finish_reason:null}]});
  if(hold){const t=setInterval(()=>res.write(': wait\n\n'),2000);res.on('close',()=>clearInterval(t));return;}
  setTimeout(()=>{send({choices:[{index:0,delta:{content:agent?'REPLYOK':'Words'},finish_reason:null}]});send({choices:[{index:0,delta:{},finish_reason:'stop'}],usage:{prompt_tokens:200,completion_tokens:2,total_tokens:202}});res.end('data: [DONE]\n\n');},300);
});}).listen(+process.env.LOOP_PORT,'127.0.0.1');
