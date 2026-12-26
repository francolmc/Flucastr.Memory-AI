import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { mkdtempSync, mkdirSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { diagnose } from '../src/diagnostic.js';
import { openAuthorizedMemory } from '../src/memory.js';
import { startLocalServer } from '../src/http-server.js';
import { createHttpAuthenticator, digestSyntheticKey } from '../src/http-auth.js';

const exec = promisify(execFile);
test('mem doctor classifies healthy, rejected and denied access without leaking or writing local state', async () => {
 const root=mkdtempSync(join(tmpdir(),'mem-doctor-')); const repo=join(root,'repo'); mkdirSync(repo); await exec('git',['init','-q'],{cwd:repo});
 const server=createServer((req,res)=>{ req.resume(); res.statusCode=Number(req.headers['x-test-status'] ?? 200); res.setHeader('content-type','application/json'); res.end(JSON.stringify({memories:[], echoed:'PRIVATE_RESPONSE_MARKER'})); });
 const original=process.cwd(); const bin=join(original,'dist/src/mem.js');
 try {
  process.chdir(repo);
  await new Promise<void>(resolve=>server.listen(0,'127.0.0.1',resolve)); const addr=server.address(); assert.ok(addr&&typeof addr!=='string');
  const base={MEM_URL:`http://127.0.0.1:${addr.port}`,MEM_TOKEN:'synthetic-secret-token-0123456789'};
  await exec('git',['config','--local','flucastr-memory.scope','project:synthetic-secret-token-0123456789'],{cwd:repo});
  const ok=await diagnose(base); assert.equal(ok.exitCode,0); assert.equal(ok.result.scope,'unavailable'); assert.equal(ok.result.authentication,'accepted');
  assert.doesNotMatch(JSON.stringify(ok),/synthetic-secret-token|PRIVATE_RESPONSE_MARKER|127\.0\.0\.1/);
  const store=openAuthorizedMemory(join(root,'diagnostic.sqlite'));
  const token='synthetic-real-http-token-0123456789';
  const local=await startLocalServer({store,auth:createHttpAuthenticator({state:{currentDigest:digestSyntheticKey(token),issuedAt:Date.now()}}),port:0});
  try {
   const actual={MEM_URL:`http://127.0.0.1:${local.address.port}`,MEM_TOKEN:token};
   assert.equal((await diagnose(actual)).result.authentication,'accepted');
   const denied=await diagnose({...actual,MEM_TOKEN:'synthetic-wrong-token-01234567890'}); assert.equal(denied.result.authentication,'rejected'); assert.equal(denied.result.connection,'connected');
  } finally { await local.close(); store.close(); }
  const cli=await exec(process.execPath,[bin,'doctor'],{cwd:repo,env:{...process.env,...base},encoding:'utf8'});
  assert.match(cli.stdout,/"authentication":"accepted"/); assert.match(cli.stdout,/"scope":"unavailable"/); assert.equal(cli.stdout.endsWith('\n'),true); assert.doesNotThrow(()=>JSON.parse(cli.stdout)); assert.doesNotMatch(cli.stdout,/synthetic-secret-token|127\.0\.0\.1|PRIVATE_RESPONSE_MARKER/);
  const before=readdirSync(root).sort(); assert.deepEqual(before,['diagnostic.sqlite','repo']);
  const empty=await diagnose({}); assert.equal(empty.result.configuration,'missing');
  const invalid=await diagnose({...base,MEM_URL:'file:///secret'}); assert.equal(invalid.result.configuration,'invalid');
  const invalidUrl='file:///SYNTHETIC_INVALID_URL_MARKER'; const invalidToken='synthetic-invalid-token-marker';
  const invalidCli: {code:number;stdout:string;stderr:string}=await exec(process.execPath,[bin,'doctor'],{cwd:repo,env:{...process.env,MEM_URL:invalidUrl,MEM_TOKEN:invalidToken},encoding:'utf8'}).then(result=>({...result,code:0}),error=>({code:Number((error as {code?:number}).code??-1),stdout:String((error as {stdout?:string}).stdout??''),stderr:String((error as {stderr?:string}).stderr??'')}));
  assert.equal(invalidCli.code,2); assert.deepEqual(JSON.parse(invalidCli.stdout),{configuration:'invalid',scope:'unavailable',connection:'not-tested',authentication:'not-tested'}); assert.equal(invalidCli.stdout.endsWith('\n'),true); assert.doesNotMatch(invalidCli.stdout+invalidCli.stderr,/SYNTHETIC_INVALID_URL_MARKER|synthetic-invalid-token-marker/);
  const noGit=join(root,'nogit'); mkdirSync(noGit); process.chdir(noGit); try { const unavailable=await diagnose(base); assert.equal(unavailable.result.scope,'unavailable'); assert.equal(unavailable.exitCode,2); } finally { process.chdir(repo); }
  assert.equal((await diagnose({...base,MEM_URL:'http://127.0.0.1:1'})).result.connection,'unavailable');
  const badScope=join(root,'invalid-scope'); mkdirSync(badScope); await exec('git',['init','-q'],{cwd:badScope}); await exec('git',['config','--local','flucastr-memory.scope','secret value'],{cwd:badScope});
  const original=process.cwd(); process.chdir(badScope); try { assert.equal((await diagnose(base)).result.scope,'invalid'); } finally { process.chdir(original); }
  // HTTP status evidence is exercised with isolated responders; no response body is returned by diagnose.
  let observedRoute=''; let observedPayload='';
  const statusServer=createServer((req,res)=>{observedRoute=req.url??'';observedPayload='';req.setEncoding('utf8');req.on('data',chunk=>observedPayload+=chunk);req.on('end',()=>{res.statusCode=req.headers.authorization==='Bearer synthetic-401'?401:req.headers.authorization==='Bearer synthetic-403'?403:200;res.end(req.headers.authorization==='Bearer synthetic-oversized'?'OVERSIZED_PRIVATE_MARKER'.repeat(300):'adversarial secret response');});});
  await new Promise<void>(resolve=>statusServer.listen(0,'127.0.0.1',resolve)); const statusAddr=statusServer.address(); assert.ok(statusAddr&&typeof statusAddr!=='string');
  try {
   const withStatus=async(token:string)=>diagnose({...base,MEM_URL:`http://127.0.0.1:${statusAddr.port}`,MEM_TOKEN:token});
   const unauthorized=await withStatus('synthetic-401'); assert.equal(unauthorized.result.authentication,'rejected'); assert.equal(unauthorized.result.connection,'connected');
   const oversized=await withStatus('synthetic-oversized'); assert.equal(oversized.exitCode,1); assert.equal(oversized.result.connection,'unavailable'); assert.equal(oversized.result.authentication,'unknown'); assert.doesNotMatch(JSON.stringify(oversized),/OVERSIZED_PRIVATE_MARKER|127\\.0\\.0\\.1/);
   assert.equal(observedRoute,'/v1/search'); assert.deepEqual(JSON.parse(observedPayload),{scope:'project:synthetic-secret-token-0123456789',query:''});
   const forbidden=await withStatus('synthetic-403'); assert.equal(forbidden.result.authentication,'access-denied'); assert.equal(forbidden.result.connection,'connected');
   assert.doesNotMatch(JSON.stringify([unauthorized,forbidden]),/adversarial|secret response|synthetic-401|synthetic-403/);
   const oversizedCli: {code:number;stdout:string;stderr:string}=await exec(process.execPath,[bin,'doctor'],{cwd:repo,env:{...process.env,MEM_URL:`http://127.0.0.1:${statusAddr.port}`,MEM_TOKEN:'synthetic-oversized'},encoding:'utf8'}).then(result=>({...result,code:0}),error=>({code:1,stdout:String((error as {stdout?:string}).stdout??''),stderr:String((error as {stderr?:string}).stderr??'')}));
   assert.equal(oversizedCli.code,1); assert.match(oversizedCli.stdout,/'connection':'unavailable'|"connection":"unavailable"/); assert.doesNotMatch(oversizedCli.stdout+oversizedCli.stderr,/OVERSIZED_PRIVATE_MARKER|127\\.0\\.0\\.1|synthetic-oversized/);
   for (const token of ['synthetic-401','synthetic-403']) {
    const authentication=token==='synthetic-401'?'rejected':'access-denied';
    const cliStatus: {code:number;stdout:string;stderr:string}=await exec(process.execPath,[bin,'doctor'],{cwd:repo,env:{...process.env,MEM_URL:`http://127.0.0.1:${statusAddr.port}`,MEM_TOKEN:token},encoding:'utf8'}).then(result=>({...result,code:0}),error=>({code:1,stdout:String((error as {stdout?:string}).stdout??''),stderr:String((error as {stderr?:string}).stderr??'')}));
    assert.equal(cliStatus.code,1); assert.match(cliStatus.stdout,new RegExp(`"authentication":"${authentication}"`)); assert.equal(cliStatus.stdout.endsWith('\n'),true); assert.doesNotThrow(()=>JSON.parse(cliStatus.stdout)); assert.doesNotMatch(cliStatus.stdout,/synthetic-401|synthetic-403|127\.0\.0\.1|adversarial|secret response/);
   }
   const malformed=await diagnose({...base,MEM_URL:`http://127.0.0.1:${statusAddr.port}`}); assert.equal(malformed.result.connection,'unavailable'); assert.equal(malformed.result.authentication,'unknown');
  } finally { await new Promise<void>((resolve,reject)=>statusServer.close(e=>e?reject(e):resolve())); }
  assert.deepEqual(readdirSync(root).sort(),['diagnostic.sqlite','invalid-scope','nogit','repo']);
 } finally { process.chdir(original); await new Promise<void>(resolve=>server.close(()=>resolve())); rmSync(root,{recursive:true,force:true}); }
});
