import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createApp} from '../apps/api/src/app.ts';
process.env.NODE_ENV='test';
test('账户隔离、CSRF、持久化、并发幂等与编辑冲突',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'workbench-test-'));let app=await createApp({dataDir:dir});
 try{
  assert.equal((await app.inject('/api/v1/records')).statusCode,401);
  const setup=await app.inject({method:'POST',url:'/api/v1/setup',payload:{password:'local-test-password'}});assert.equal(setup.statusCode,200);
  const cookie=setup.cookies[0].name+'='+setup.cookies[0].value;const headers={cookie,'x-csrf-token':setup.json().csrf};
  const body={kind:'task',title:'中文任务',body:'记录',status:'todo',priority:'normal',date:'2026-12-12',startsAt:'',endsAt:'',projectId:''};
  assert.equal((await app.inject({method:'POST',url:'/api/v1/records',headers:{cookie},payload:body})).statusCode,403);
  const create=()=>app.inject({method:'POST',url:'/api/v1/records',headers:{...headers,'idempotency-key':'same-request'},payload:body});
  const responses=await Promise.all([create(),create()]);assert.deepEqual(responses.map(r=>r.statusCode).sort(),[200,201]);
  const record=responses[0].json();assert.equal((await app.inject({url:'/api/v1/records',headers})).json().length,1);
  const update=()=>app.inject({method:'PUT',url:'/api/v1/records/'+record.id,headers,payload:{...body,status:'done',version:1}});
  assert.equal((await update()).statusCode,200);assert.equal((await update()).statusCode,409);
  assert.equal((await app.inject({method:'POST',url:'/api/v1/records',headers:{...headers,'idempotency-key':'bad-date'},payload:{...body,date:'2026-02-30'}})).statusCode,400);
  assert.equal((await app.inject({method:'POST',url:'/api/v1/records',headers:{...headers,'idempotency-key':'bad-event'},payload:{...body,kind:'event',startsAt:'2026-12-12T12:00:00Z',endsAt:'2026-12-12T11:00:00Z'}})).statusCode,400);
  await app.close();app=await createApp({dataDir:dir});
  const rows=(await app.inject({url:'/api/v1/records',headers})).json();assert.equal(rows[0].status,'done');assert.equal(rows[0].version,2);
  assert.equal((await app.inject({method:'DELETE',url:'/api/v1/records/'+record.id,headers,payload:{version:2}})).statusCode,200);
  assert.equal((await app.inject({url:'/api/v1/records',headers})).json().length,0);
  assert.equal((await app.inject({url:'/api/v1/export',headers})).json().records.length,1);
  assert.equal((await app.inject({method:'POST',url:'/api/v1/logout',headers})).statusCode,200);
  assert.equal((await app.inject({url:'/api/v1/records',headers})).statusCode,401);
 }finally{await app.close();await rm(dir,{recursive:true,force:true});}
});
