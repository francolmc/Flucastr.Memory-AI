import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { request } from 'node:http';
import { execFile, execFileSync } from 'node:child_process';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { fileURLToPath } from 'node:url';
import { dirname } from 'node:path';
import { promisify } from 'node:util';
import { startServe } from '../src/serve.js';

const exec = promisify(execFile);
const admin = 'synthetic-admin-credential-0123456789';
const mcpBin = join(dirname(fileURLToPath(import.meta.url)), '../src/mcp/index.js');
const agent = 'synthetic-agent-credential-0123456789';
const send = (port: number, token: string, path: string, data: unknown) => new Promise<{status:number;text:string}>((resolve,reject) => {
  const req = request({host:'127.0.0.1',port,path,method:'POST',headers:{authorization:`Bearer ${token}`,'content-type':'application/json'}},res => { let text=''; res.setEncoding('utf8'); res.on('data',x=>text+=x); res.on('end',()=>resolve({status:res.statusCode!,text})); });
  req.on('error',reject); req.end(JSON.stringify(data));
});
test('MCP proposal stays local; privileged CLI confirmation stores and permits deletion', async () => {
  const home = await mkdtemp(join(tmpdir(),'b24i-')); let server: Awaited<ReturnType<typeof startServe>> | undefined;
  const project = join(home,'project'); await mkdir(project);
  execFileSync('git',['init','-q'],{cwd:project});
  execFileSync('git',['config','--local','flucastr-memory.scope','project:one'],{cwd:project});
  const stateHome = join(home,'state'); const configHome = join(home,'config');
  const isolatedEnv = {...process.env,HOME:home,XDG_STATE_HOME:stateHome,XDG_CONFIG_HOME:configHome,MEM_AGENT:'b24i-synthetic-agent'};
  let client: Client | undefined;
  try {
    server = await startServe(['--port','0'],{...isolatedEnv,MEM_DB:join(home,'memory.sqlite'),MEM_TOKEN:admin,MEM_RESTRICTED_TOKEN:agent,MEM_RESTRICTED_SCOPE:'project:one',MEM_RESTRICTED_AUTONOMY:'true'},home);
    const url=`http://127.0.0.1:${server.address.port}`;
    client=new Client({name:'b24i-test',version:'1.0'});
    const transport=new StdioClientTransport({command:process.execPath,args:[mcpBin],cwd:project,env:{PATH:process.env.PATH??'',HOME:home,XDG_STATE_HOME:stateHome,XDG_CONFIG_HOME:configHome,MEM_URL:url,MEM_TOKEN:agent,MEM_AGENT:'b24i-synthetic-agent'}});
    await client.connect(transport);
    const result=await client.callTool({name:'memory_propose',arguments:{proposals:[{type:'decision',text:'synthetic review proposal',scope:'project:one'}]}});
    assert.equal(result.isError,undefined);
    const content=(result as {content?:Array<{type:string;text?:string}>}).content?.find(item=>item.type==='text');
    const proposal=JSON.parse(content?.text??'') as {proposals:Array<{id:string}>};
    const id=proposal.proposals[0]!.id;
    assert.deepEqual(JSON.parse((await exec(process.execPath,[join(process.cwd(),'dist/src/mem.js'),'search','--scope','project:one','--query','review proposal'],{cwd:home,env:{...isolatedEnv,MEM_URL:url,MEM_TOKEN:admin},encoding:'utf8'})).stdout).memories,[]);
    assert.equal((await send(server.address.port,agent,'/v1/memories',{memory:{id:'direct-write',type:'decision',scope:'project:one',text:'synthetic forbidden',origin:'test',date:'2026-06-01'}})).status,403);
    const cli=join(process.cwd(),'dist/src/mem.js');
    const run=(...args:string[])=>exec(process.execPath,[cli,...args],{cwd:project,env:{...isolatedEnv,MEM_URL:url,MEM_TOKEN:admin},encoding:'utf8'});
    assert.match((await run('proposals')).stdout,new RegExp(id));
    await run('confirm','--id',id);
    assert.doesNotMatch((await run('proposals')).stdout,new RegExp(id));
    assert.equal(JSON.parse((await run('search','--scope','project:one','--query','review proposal')).stdout).memories[0].id,id);
    await run('forget','--id',id);
    assert.deepEqual(JSON.parse((await run('search','--scope','project:one','--query','review proposal')).stdout).memories,[]);
  } finally { await client?.close(); await server?.close(); await rm(home,{recursive:true,force:true}); }
});
