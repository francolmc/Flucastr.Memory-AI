import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { request } from 'node:http';
import { execFile, spawn } from 'node:child_process';
import { promisify } from 'node:util';
import { pathToFileURL } from 'node:url';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { startServe } from '../src/serve.js';

const exec = promisify(execFile);
const admin = 'b25c-synthetic-human-privileged-credential';
const agent = 'b25c-synthetic-restricted-agent-credential';
const memBin = join(process.cwd(), 'dist/src/mem.js');
const mcpBin = join(process.cwd(), 'dist/src/mcp/index.js');
const claudeHook = join(process.cwd(), 'integrations/claude-session-start.mjs');
const piModule = pathToFileURL(join(process.cwd(), 'integrations/pi-memory.mjs')).href;
const send = (port:number, token:string, data:unknown) => new Promise<number>((resolve,reject) => {
  const req=request({host:'127.0.0.1',port,path:'/v1/memories',method:'POST',headers:{authorization:`Bearer ${token}`,'content-type':'application/json'}},res=>{res.resume();res.on('end',()=>resolve(res.statusCode??0));});
  req.on('error',reject); req.end(JSON.stringify(data));
});
const parse = (value:string) => JSON.parse(value) as {proposals:Array<{id:string}>;savedToServer?:boolean};
const runHook = (cwd:string, env:NodeJS.ProcessEnv) => new Promise<{stdout:string;stderr:string}>((resolve,reject)=>{
  const child=spawn(process.execPath,[claudeHook],{cwd,env,stdio:['pipe','pipe','pipe']}); let stdout='',stderr='';
  child.stdout.setEncoding('utf8').on('data',chunk=>stdout+=chunk); child.stderr.setEncoding('utf8').on('data',chunk=>stderr+=chunk);
  child.once('error',reject); child.once('close',code=>code===0?resolve({stdout,stderr}):reject(new Error(`hook exited ${code}: ${stderr}`)));
  child.stdin.end(JSON.stringify({hook_event_name:'SessionStart',cwd}));
});

test('Claude real SessionStart policy drives isolated local proposal and human review',async()=>{
  const root=await mkdtemp(join(tmpdir(),'b25c-claude-')); let server:Awaited<ReturnType<typeof startServe>>|undefined;
  const project=join(root,'project'), home=join(root,'home'), state=join(root,'state'), config=join(root,'config');
  await Promise.all([mkdir(project),mkdir(home),mkdir(state),mkdir(config)]);
  await exec('git',['init','-q'],{cwd:project}); await exec('git',['config','--local','flucastr-memory.scope','project:b25c-claude'],{cwd:project});
  const common={PATH:process.env.PATH??'',HOME:home,XDG_STATE_HOME:state,XDG_CONFIG_HOME:config};
  try {
    server=await startServe(['--port','0'],{...common,MEM_DB:join(root,'memory.sqlite'),MEM_TOKEN:admin,MEM_RESTRICTED_TOKEN:agent,MEM_RESTRICTED_SCOPE:'project:b25c-claude',MEM_RESTRICTED_AUTONOMY:'true'},root);
    const url=`http://127.0.0.1:${server.address.port}`;
    const hook=await runHook(project,{...common,MEM_URL:url,MEM_TOKEN:agent});
    const hookPayload=JSON.parse(hook.stdout) as {systemMessage:string;hookSpecificOutput:{additionalContext:string}};
    assert.equal(hookPayload.systemMessage,'Memoria: no disponible');
    const policy=hookPayload.hookSpecificOutput.additionalContext;
    assert.match(policy,/propuestas locales/); assert.match(policy,/Continúa sin esperar respuesta/); assert.match(policy,/proceso humano separado con autorización privilegiada/); assert.match(policy,/No solicites, recibas ni uses el token privilegiado/);
    // Deterministic simulated agent acts only after checking the real hook's policy.
    assert.equal(process.env.MEM_TOKEN,undefined);
    const agentRun=(...args:string[])=>exec(process.execPath,[memBin,...args],{cwd:project,env:{...common,MEM_URL:url,MEM_TOKEN:agent},encoding:'utf8'});
    const proposal=parse((await agentRun('propose','--type','decision','--text','Claude simulated isolated proposal','--scope','project:b25c-claude')).stdout);
    assert.equal(proposal.savedToServer,false); const id=proposal.proposals[0]!.id;
    assert.deepEqual(parse((await agentRun('proposals')).stdout).proposals.map(p=>p.id),[id]);
    assert.deepEqual(JSON.parse((await agentRun('search','--scope','project:b25c-claude','--query','Claude simulated isolated proposal')).stdout).memories,[]);
    assert.equal(await send(server.address.port,agent,{memory:{id:'restricted-direct',type:'decision',scope:'project:b25c-claude',text:'forbidden',origin:'test',date:'2026-11-08'}}),403);
    const human=(...args:string[])=>exec(process.execPath,[memBin,...args],{cwd:project,env:{...common,MEM_URL:url,MEM_TOKEN:admin},encoding:'utf8'});
    assert.match((await human('proposals')).stdout,new RegExp(id)); await human('confirm','--id',id);
    assert.equal(JSON.parse((await human('search','--scope','project:b25c-claude','--query','Claude simulated isolated proposal')).stdout).memories[0].id,id);
    await human('forget','--id',id);
    assert.deepEqual(JSON.parse((await human('search','--scope','project:b25c-claude','--query','Claude simulated isolated proposal')).stdout).memories,[]);
  } finally { await server?.close(); await rm(root,{recursive:true,force:true}); }
});

test('Pi real extension events drive a second isolated local proposal and human review',async()=>{
  const root=await mkdtemp(join(tmpdir(),'b25c-pi-')); let server:Awaited<ReturnType<typeof startServe>>|undefined; let client:Client|undefined;
  const project=join(root,'project'), home=join(root,'home'), state=join(root,'state'), config=join(root,'config');
  await Promise.all([mkdir(project),mkdir(home),mkdir(state),mkdir(config)]);
  await exec('git',['init','-q'],{cwd:project}); await exec('git',['config','--local','flucastr-memory.scope','project:b25c-pi'],{cwd:project});
  const common={PATH:process.env.PATH??'',HOME:home,XDG_STATE_HOME:state,XDG_CONFIG_HOME:config};
  try {
    server=await startServe(['--port','0'],{...common,MEM_DB:join(root,'memory.sqlite'),MEM_TOKEN:admin,MEM_RESTRICTED_TOKEN:agent,MEM_RESTRICTED_SCOPE:'project:b25c-pi',MEM_RESTRICTED_AUTONOMY:'true'},root);
    const url=`http://127.0.0.1:${server.address.port}`;
    const {createPiMemoryExtension}=await import(piModule);
    const handlers=new Map<string,(...args:any[])=>unknown>();
    createPiMemoryExtension({env:{...common,MEM_URL:url,MEM_TOKEN:agent}})({on:(name:string,fn:(...args:any[])=>unknown)=>handlers.set(name,fn)} as any);
    await handlers.get('session_start')!({}, {cwd:project});
    const policy=await handlers.get('before_agent_start')!({systemPrompt:'simulated controller'}) as {systemPrompt:string};
    assert.match(policy.systemPrompt,/propuestas locales/); assert.match(policy.systemPrompt,/Continúa sin esperar respuesta/); assert.match(policy.systemPrompt,/proceso humano separado con autorización privilegiada/); assert.match(policy.systemPrompt,/No solicites, recibas ni uses el token privilegiado/);
    client=new Client({name:'b25f-pi-test',version:'1.0'});
    const transport=new StdioClientTransport({command:process.execPath,args:[mcpBin],cwd:project,env:{PATH:process.env.PATH??'',HOME:home,XDG_STATE_HOME:state,XDG_CONFIG_HOME:config,MEM_URL:url,MEM_TOKEN:agent}});
    await client.connect(transport);
    const result=await client.callTool({name:'memory_propose',arguments:{proposals:[{type:'decision',text:'Pi simulated isolated proposal',scope:'project:b25c-pi'}]}});
    assert.equal(result.isError,undefined);
    const content=(result as {content?:Array<{type:string;text?:string}>}).content?.find(item=>item.type==='text');
    const proposal=parse(content?.text??'');
    assert.equal(proposal.savedToServer,false); const id=proposal.proposals[0]!.id;
    assert.deepEqual(parse((await exec(process.execPath,[memBin,'proposals'],{cwd:project,env:{...common,MEM_URL:url,MEM_TOKEN:agent},encoding:'utf8'})).stdout).proposals.map(p=>p.id),[id]);
    assert.deepEqual(JSON.parse((await exec(process.execPath,[memBin,'search','--scope','project:b25c-pi','--query','Pi simulated isolated proposal'],{cwd:project,env:{...common,MEM_URL:url,MEM_TOKEN:admin},encoding:'utf8'})).stdout).memories,[]);
    assert.equal(await send(server.address.port,agent,{memory:{id:'restricted-direct',type:'decision',scope:'project:b25c-pi',text:'forbidden',origin:'test',date:'2026-11-08'}}),403);
    const human=(...args:string[])=>exec(process.execPath,[memBin,...args],{cwd:project,env:{...common,MEM_URL:url,MEM_TOKEN:admin},encoding:'utf8'});
    assert.match((await human('proposals')).stdout,new RegExp(id)); await human('confirm','--id',id);
    assert.equal(JSON.parse((await human('search','--scope','project:b25c-pi','--query','Pi simulated isolated proposal')).stdout).memories[0].id,id);
    await human('forget','--id',id); assert.deepEqual(JSON.parse((await human('search','--scope','project:b25c-pi','--query','Pi simulated isolated proposal')).stdout).memories,[]);
    assert.doesNotMatch(policy.systemPrompt,/MEM_TOKEN|privileged-credential/);
  } finally { await client?.close(); await server?.close(); await rm(root,{recursive:true,force:true}); }
});

test('both integrations return promptly and permit local proposal when server is absent',async()=>{
  const root=await mkdtemp(join(tmpdir(),'b25c-offline-'));
  const project=join(root,'project'), home=join(root,'home'), state=join(root,'state'), config=join(root,'config');
  await Promise.all([mkdir(project),mkdir(home),mkdir(state),mkdir(config)]);
  await exec('git',['init','-q'],{cwd:project}); await exec('git',['config','--local','flucastr-memory.scope','project:b25c-offline'],{cwd:project});
  const common={PATH:process.env.PATH??'',HOME:home,XDG_STATE_HOME:state,XDG_CONFIG_HOME:config};
  try {
    const started=Date.now();
    const hook=await runHook(project,{...common,MEM_URL:'http://127.0.0.1:1',MEM_TOKEN:agent});
    const hookPayload=JSON.parse(hook.stdout) as {systemMessage:string;hookSpecificOutput:{additionalContext:string}};
    assert.equal(hookPayload.systemMessage,'Memoria: no disponible');
    const claudePolicy=hookPayload.hookSpecificOutput.additionalContext;
    assert.match(claudePolicy,/Continúa sin esperar respuesta/);
    const {createPiMemoryExtension}=await import(piModule); const handlers=new Map<string,(...args:any[])=>unknown>();
    createPiMemoryExtension({env:{...common,MEM_URL:'http://127.0.0.1:1',MEM_TOKEN:agent}})({on:(name:string,fn:(...args:any[])=>unknown)=>handlers.set(name,fn)} as any);
    await handlers.get('session_start')!({}, {cwd:project});
    const pi=await handlers.get('before_agent_start')!({systemPrompt:'continue'}) as {systemPrompt:string;message?:unknown};
    assert.match(pi.systemPrompt,/Continúa sin esperar respuesta/); assert.equal(pi.message,undefined);
    for(const [label,env] of [['claude',{...common,MEM_URL:'http://127.0.0.1:1',MEM_TOKEN:agent}],['pi',{...common,MEM_URL:'http://127.0.0.1:1',MEM_TOKEN:agent}]] as const) {
      const out=parse((await exec(process.execPath,[memBin,'propose','--type','decision','--text',`${label} offline proposal`,'--scope','project:b25c-offline'],{cwd:project,env,encoding:'utf8'})).stdout);
      assert.equal(out.savedToServer,false); assert.equal(out.proposals.length,1);
    }
    assert.ok(Date.now()-started<5000,`offline integrations took ${Date.now()-started}ms`);
    assert.deepEqual(JSON.parse(await readFile(join(state,'flucastr-memory-ai/proposals.json'),'utf8')).map((p:{text:string})=>p.text).sort(),['claude offline proposal','pi offline proposal']);
    assert.deepEqual(await import('../src/storage/memory.js').then(({openAuthorizedMemory})=>{const db=openAuthorizedMemory(join(root,'absent.sqlite'));try{return db.recent({scope:'project:b25c-offline',limit:10});}finally{db.close();}}),[]);
  } finally { await rm(root,{recursive:true,force:true}); }
});
