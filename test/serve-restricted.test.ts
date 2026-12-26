import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { request } from 'node:http';
import { startServe } from '../src/serve.js';

const admin = 'synthetic-admin-credential-0123456789';
const agent = 'synthetic-agent-credential-0123456789';
const send = (port: number, token: string, path: string, data: unknown) => new Promise<{status:number;text:string}>((resolve,reject) => {
  const req = request({host:'127.0.0.1',port,path,method:'POST',headers:{authorization:`Bearer ${token}`,'content-type':'application/json'}},res => { let text=''; res.setEncoding('utf8'); res.on('data',x=>text+=x); res.on('end',()=>resolve({status:res.statusCode!,text})); });
  req.on('error',reject); req.end(JSON.stringify(data));
});
const memory = (id:string, scope:string) => ({memory:{id,type:'decision',scope,text:`synthetic ${id}`,origin:'synthetic',date:'2026-06-01'}});
test('startServe restricted agent is scoped and optional autonomy follows exact setting', async () => {
  const home=await mkdtemp(join(tmpdir(),'b24c-')); let server:Awaited<ReturnType<typeof startServe>>|undefined;
  try {
    const base={...process.env,MEM_DB:join(home,'memory.sqlite'),MEM_TOKEN:admin,MEM_RESTRICTED_TOKEN:agent,MEM_RESTRICTED_SCOPE:'project:one'};
    for (const enabled of ['true','false']) {
      server=await startServe(['--port','0'],{...base,MEM_RESTRICTED_AUTONOMY:enabled},home);
      assert.equal((await send(server.address.port,agent,'/v1/search',{scope:'project:one',query:''})).status,200);
      assert.equal((await send(server.address.port,agent,'/v1/search',{scope:'project:two',query:''})).status,403);
      assert.equal((await send(server.address.port,agent,'/v1/autonomous-memories',memory(`agent-${enabled}`,'project:one'))).status,403);
      assert.deepEqual(JSON.parse((await send(server.address.port,admin,'/v1/search',{scope:'project:one',query:`agent-${enabled}`})).text).memories,[]);
      assert.equal((await send(server.address.port,agent,'/v1/memories',memory(`normal-${enabled}`,'project:one'))).status,403);
      assert.equal((await send(server.address.port,agent,'/v1/forget',{id:'none'})).status,403);
      await server.close(); server=undefined;
    }
    server=await startServe(['--port','0'],{...process.env,MEM_DB:join(home,'default.sqlite'),MEM_TOKEN:admin},home);
    assert.equal((await send(server.address.port,agent,'/v1/search',{scope:'project:one',query:''})).status,401);
  } finally { await server?.close(); await rm(home,{recursive:true,force:true}); }
});

test('startServe rejects malformed restricted configuration with generic errors', async () => {
  const home=await mkdtemp(join(tmpdir(),'b24c-invalid-'));
  try {
    const base={...process.env,MEM_DB:join(home,'memory.sqlite'),MEM_TOKEN:admin};
    const bad=[
      {MEM_RESTRICTED_TOKEN:agent},
      {MEM_RESTRICTED_TOKEN:agent,MEM_RESTRICTED_SCOPE:'project:one',MEM_RESTRICTED_AUTONOMY:''},
      {MEM_RESTRICTED_TOKEN:'short',MEM_RESTRICTED_SCOPE:'project:one',MEM_RESTRICTED_AUTONOMY:'true'},
      {MEM_RESTRICTED_TOKEN:agent,MEM_RESTRICTED_SCOPE:'general',MEM_RESTRICTED_AUTONOMY:'true'},
      {MEM_RESTRICTED_TOKEN:agent,MEM_RESTRICTED_SCOPE:'project:one',MEM_RESTRICTED_AUTONOMY:'yes'},
      {MEM_RESTRICTED_TOKEN:admin,MEM_RESTRICTED_SCOPE:'project:one',MEM_RESTRICTED_AUTONOMY:'false'},
    ];
    for (const extra of bad) await assert.rejects(startServe(['--port','0'],{...base,...extra},home),err=>err instanceof Error && err.message==='Unable to start server');
  } finally { await rm(home,{recursive:true,force:true}); }
});
