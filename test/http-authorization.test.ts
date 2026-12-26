import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { request } from 'node:http';
import { openAuthorizedMemory } from '../src/memory.js';
import { startLocalServer } from '../src/http-server.js';

const adminKey = 'synthetic-admin-key-012345678901234567';
const agentKey = 'synthetic-agent-key-012345678901234567';
const auth = (key: string) => ({ validate: (h: Headers) => h.get('authorization') === `Bearer ${key}` }) as never;
test('HTTP authorization derives trusted principal, restricts agent operations, and fails closed on overlapping credentials', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'b24b-')); const store = openAuthorizedMemory(join(dir, 'memory.sqlite'));
  let calls = 0;
  const measured = { save: (...args: Parameters<typeof store.save>) => { calls++; return store.save(...args); }, replace: (...args: Parameters<typeof store.replace>) => { calls++; return store.replace(...args); }, markConflict: (...args: Parameters<typeof store.markConflict>) => { calls++; return store.markConflict(...args); }, search: (...args: Parameters<typeof store.search>) => { calls++; return store.search(...args); }, recent: (...args: Parameters<typeof store.recent>) => { calls++; return store.recent(...args); }, forget: (...args: Parameters<typeof store.forget>) => { calls++; return store.forget(...args); }, close: () => store.close() };
  let server: Awaited<ReturnType<typeof startLocalServer>> | undefined;
  try {
    server = await startLocalServer({ store: measured, auth: auth(adminKey), agent: { auth: auth(agentKey), projectScope: 'project:one', enabled: true }, port: 0 });
    const send = (key: string, path: string, data: unknown) => new Promise<{status:number; text:string}>((resolve,reject) => { const req=request({host:'127.0.0.1',port:server!.address.port,path,method:'POST',headers:{authorization:`Bearer ${key}`,'content-type':'application/json'}},res=>{let text='';res.setEncoding('utf8');res.on('data',x=>text+=x);res.on('end',()=>resolve({status:res.statusCode!,text}));});req.on('error',reject);req.end(JSON.stringify(data)); });
    const mem = (id: string, scope: string, type = 'decision') => ({id, type, scope, text:`synthetic ${id}`, origin:'synthetic', date:'2026-06-01'});
    assert.equal((await send(agentKey,'/v1/memories',{memory:mem('blocked','project:one')})).status,403);
    assert.equal(calls,0);
    for (const [id, type] of [['mine','decision'],['rule','rule'],['learning','learning']]) {
      assert.equal((await send(agentKey,'/v1/autonomous-memories',{memory:mem(id,'project:one',type)})).status,403);
    }
    assert.deepEqual(store.recent({scope:'project:one',limit:10}),[]);
    assert.equal((await send(agentKey,'/v1/autonomous-memories',{memory:mem('general','general')})).status,403);
    assert.equal((await send(agentKey,'/v1/autonomous-memories',{memory:mem('other','project:two')})).status,403);
    assert.equal((await send(agentKey,'/v1/autonomous-memories',{memory:{...mem('extra','project:one'),confirmed:true}})).status,400);
    assert.deepEqual(store.recent({scope:'project:one',limit:10}),[]);
    assert.equal((await send(agentKey,'/v1/search',{scope:'project:one',query:'synthetic'})).status,200);
    assert.equal((await send(agentKey,'/v1/recent',{scope:'general'})).status,200);
    assert.equal((await send(agentKey,'/v1/search',{scope:'project:two',query:'synthetic'})).status,403);
    assert.equal((await send(agentKey,'/v1/forget',{id:'mine'})).status,403);
    assert.equal((await send(agentKey,'/v1/nope',{})).status,403);
    assert.equal((await send(adminKey,'/v1/memories',{memory:mem('admin','general')})).status,200);
    assert.equal((await send(adminKey,'/v1/autonomous-memories',{memory:mem('admin-agent','project:one')})).status,403);
    const before = calls;
    await server.close(); server = undefined;
    const ambiguous = await startLocalServer({store:measured,auth:auth(adminKey),agent:{auth:auth(adminKey),projectScope:'project:one',enabled:true},port:0});
    try {
      const result = await new Promise<number>((resolve,reject)=>{const req=request({host:'127.0.0.1',port:ambiguous.address.port,path:'/v1/search',method:'POST',headers:{authorization:`Bearer ${adminKey}`,'content-type':'application/json'}},res=>{res.resume();res.on('end',()=>resolve(res.statusCode!));});req.on('error',reject);req.end('{"scope":"general","query":"x"}');});
      assert.equal(result,401); assert.equal(calls,before);
    } finally { await ambiguous.close(); }
  } finally { await server?.close(); measured.close(); rmSync(dir,{recursive:true,force:true}); }
});

test('disabled agent cannot save autonomous memories', async () => {
  const dir=mkdtempSync(join(tmpdir(),'b24b-off-')); const store=openAuthorizedMemory(join(dir,'memory.sqlite'));
  const server=await startLocalServer({store,auth:auth(adminKey),agent:{auth:auth(agentKey),projectScope:'project:one',enabled:false},port:0});
  try {
    const result=await new Promise<number>((resolve,reject)=>{const req=request({host:'127.0.0.1',port:server.address.port,path:'/v1/autonomous-memories',method:'POST',headers:{authorization:`Bearer ${agentKey}`,'content-type':'application/json'}},res=>{res.resume();res.on('end',()=>resolve(res.statusCode!));});req.on('error',reject);req.end(JSON.stringify({memory:{id:'no',type:'decision',scope:'project:one',text:'synthetic',origin:'synthetic',date:'2026-06-01'}}));});
    assert.equal(result,403); assert.deepEqual(store.search({scope:'project:one',query:'synthetic'}),[]);
  } finally { await server.close(); store.close(); rmSync(dir,{recursive:true,force:true}); }
});
