import Fastify from 'fastify';
import cookie from '@fastify/cookie';
import multipart from '@fastify/multipart';
import staticPlugin from '@fastify/static';
import { Type } from '@sinclair/typebox';
import { sql } from 'drizzle-orm';
import { randomUUID, randomBytes, scryptSync, timingSafeEqual,createHash } from 'node:crypto';
import { mkdir, writeFile, readFile, unlink, stat } from 'node:fs/promises';
import { resolve } from 'node:path';
import { database } from './db.ts';
import { RecordInput, type RecordInputType, type WorkRecord } from '../../../packages/contracts/src/index.ts';

const hash = (password:string,salt=randomBytes(16).toString('hex'))=>`${salt}:${scryptSync(password,salt,64).toString('hex')}`;
const check = (password:string,value:string)=>{ const [salt,key]=value.split(':');return timingSafeEqual(Buffer.from(key,'hex'),Buffer.from(hash(password,salt).split(':')[1],'hex')); };
const passwordBody = Type.Object({password:Type.String({minLength:12,maxLength:128})},{additionalProperties:false});
export async function createApp(options:{dataDir?:string;databaseUrl?:string;secure?:boolean;maxUploadMb?:number}={}) {
 const dataDir=resolve(options.dataDir??process.env.DATA_DIR??'data');
 const secure=options.secure??process.env.COOKIE_SECURE==='true';
 const db=await database(dataDir,options.databaseUrl??process.env.DATABASE_URL);
 const maxUploadMb=options.maxUploadMb??Number(process.env.MAX_UPLOAD_MB??20);
 const app=Fastify({logger:process.env.NODE_ENV!=='test',bodyLimit:2*1024*1024});
 await app.register(cookie);await app.register(multipart,{limits:{fileSize:maxUploadMb*1024*1024,files:1}});
 const files=resolve(dataDir,'files');await mkdir(files,{recursive:true});
 app.setErrorHandler((cause,_req,reply)=>{const error=cause as {statusCode?:number;code?:string;message:string};app.log.error(cause);reply.code(error.statusCode??500).send({code:error.code??'ERROR',message:error.statusCode&&error.statusCode<500?error.message:'服务暂时不可用，请稍后重试',requestId:_req.id});});
 app.addHook('onClose',async()=>db.close());
 let failures:{at:number;count:number}={at:Date.now(),count:0};
 const session=async(req:any)=>{const token=req.cookies.session;return token?(await db.query(sql`SELECT * FROM sessions WHERE token=${token} AND expires_at>now()`))[0]:null;};
 const login=async(reply:any)=>{const token=randomBytes(32).toString('hex'),csrf=randomBytes(24).toString('hex');await db.query(sql`INSERT INTO sessions VALUES (${token},${csrf},now()+interval '7 days')`);reply.setCookie('session',token,{path:'/',httpOnly:true,secure,sameSite:'strict',maxAge:604800});return {csrf};};
 app.addHook('preHandler',async(req,reply)=>{
   if(!['GET','HEAD','OPTIONS'].includes(req.method)&&req.headers.origin&&new URL(req.headers.origin).host!==req.headers.host)return reply.code(403).send({message:'请求来源不匹配'});
   if(!req.url.startsWith('/api/v1/')||['/api/v1/state','/api/v1/setup','/api/v1/login'].includes(req.url.split('?')[0]))return;
   const s=await session(req);if(!s)return reply.code(401).send({code:'UNAUTHORIZED',message:'请先登录'});
   if(!['GET','HEAD','OPTIONS'].includes(req.method)&&req.headers['x-csrf-token']!==s.csrf)return reply.code(403).send({code:'CSRF',message:'会话校验失败，请刷新页面'});
 });
 app.get('/api/v1/state',async(req)=>({initialized:(await db.query(sql`SELECT id FROM owner`)).length>0,authenticated:!!await session(req),csrf:(await session(req))?.csrf,database:db.mode,maxUploadMb}));
 app.post<{Body:{password:string}}>('/api/v1/setup',{schema:{body:passwordBody}},async(req,reply)=>{const created=await db.query(sql`INSERT INTO owner VALUES (1,${hash(req.body.password)}) ON CONFLICT DO NOTHING RETURNING id`);if(!created.length)return reply.code(409).send({message:'已经初始化，请登录'});return login(reply);});
 app.post<{Body:{password:string}}>('/api/v1/login',{schema:{body:passwordBody}},async(req,reply)=>{
   if(Date.now()-failures.at>60000)failures={at:Date.now(),count:0};
   if(++failures.count>10)return reply.code(429).send({message:'尝试过于频繁，请一分钟后重试'});
   const owner=(await db.query(sql`SELECT password_hash FROM owner`))[0];
   if(!owner||!check(req.body.password,owner.password_hash))return reply.code(401).send({message:'密码不正确'});
   failures.count=0;return login(reply);
 });
 app.post('/api/v1/logout',async(req,reply)=>{await db.query(sql`DELETE FROM sessions WHERE token=${req.cookies.session!}`);reply.clearCookie('session',{path:'/'});return {ok:true};});
 app.get('/api/v1/records',async()=>db.query<WorkRecord>(sql`SELECT * FROM records WHERE "deletedAt" IS NULL ORDER BY "createdAt" DESC`));
 function validate(data:RecordInputType){if(!data.title.trim())return '标题不能为空';if(data.kind==='event'&&(!Number.isFinite(Date.parse(data.startsAt))||!Number.isFinite(Date.parse(data.endsAt))||Date.parse(data.endsAt)<=Date.parse(data.startsAt)))return '请填写有效的日程起止时间';if(data.date&&(!Number.isFinite(Date.parse(data.date))||new Date(data.date).toISOString().slice(0,10)!==data.date))return '日期无效';}
 app.post<{Body:RecordInputType}>('/api/v1/records',{schema:{body:RecordInput}},async(req,reply)=>{
   const error=validate(req.body);if(error)return reply.code(400).send({message:error});
   const key=req.headers['idempotency-key'];if(typeof key!=='string'||key.length>100)return reply.code(400).send({message:'缺少提交标识'});
   const b=req.body,digest=createHash('sha256').update(key).digest('hex').slice(0,32),id=[digest.slice(0,8),digest.slice(8,12),digest.slice(12,16),digest.slice(16,20),digest.slice(20)].join('-');
   const inserted=await db.query(sql`INSERT INTO records (id,kind,title,body,status,priority,date,"startsAt","endsAt","projectId") VALUES (${id},${b.kind},${b.title.trim()},${b.body},${b.status},${b.priority},${b.date},${b.startsAt},${b.endsAt},${b.projectId}) ON CONFLICT DO NOTHING RETURNING *`);
   const record=inserted[0]??(await db.query(sql`SELECT * FROM records WHERE id=${id}`))[0];return reply.code(inserted.length?201:200).send(record);
 });
 app.put<{Params:{id:string};Body:RecordInputType & {version:number}}>('/api/v1/records/:id',{schema:{body:Type.Object({...RecordInput.properties,version:Type.Integer({minimum:1})},{additionalProperties:false})}},async(req,reply)=>{
   const b=req.body,error=validate(b);if(error)return reply.code(400).send({message:error});
   const [record]=await db.query(sql`UPDATE records SET title=${b.title.trim()},body=${b.body},status=${b.status},priority=${b.priority},date=${b.date},"startsAt"=${b.startsAt},"endsAt"=${b.endsAt},"projectId"=${b.projectId},version=version+1,"updatedAt"=now() WHERE id::text=${req.params.id} AND kind=${b.kind} AND version=${b.version} AND "deletedAt" IS NULL RETURNING *`);
   return record??reply.code(409).send({message:'内容已在其他页面更新，请刷新后重试',code:'CONFLICT'});
 });
 app.delete<{Params:{id:string};Body:{version:number}}>('/api/v1/records/:id',{schema:{body:Type.Object({version:Type.Integer()})}},async(req,reply)=>{const rows=await db.query(sql`UPDATE records SET "deletedAt"=now(),version=version+1 WHERE id::text=${req.params.id} AND version=${req.body.version} AND "deletedAt" IS NULL RETURNING id`);return rows.length?{ok:true}:reply.code(409).send({message:'记录已更新，请刷新后重试'});});
 app.get('/api/v1/files',()=>db.query(sql`SELECT * FROM attachments ORDER BY "createdAt" DESC`));
 app.post('/api/v1/files',async(req,reply)=>{
   const file=await req.file();if(!file)return reply.code(400).send({message:'请选择文件'});
   const buffer=await file.toBuffer();const id=randomUUID();await writeFile(resolve(files,id),buffer);
   try{const [record]=await db.query(sql`INSERT INTO attachments (id,name,size) VALUES (${id},${file.filename.slice(0,200)},${buffer.length}) RETURNING *`);return record;}catch(e){await unlink(resolve(files,id));throw e;}
 });
 app.get<{Params:{id:string}}>('/api/v1/files/:id',async(req,reply)=>{const [file]=await db.query(sql`SELECT * FROM attachments WHERE id::text=${req.params.id}`);if(!file)return reply.code(404).send({message:'文件不存在'});reply.header('Content-Type','application/octet-stream').header('X-Content-Type-Options','nosniff').header('Content-Disposition',`attachment; filename*=UTF-8''${encodeURIComponent(file.name)}`);return readFile(resolve(files,file.id));});
 app.get('/api/v1/export',async()=>({version:1,exportedAt:new Date().toISOString(),records:await db.query(sql`SELECT * FROM records`),attachments:await db.query(sql`SELECT * FROM attachments`)}));
 const web=resolve('dist/web');if(await stat(web).then(()=>true).catch(()=>false)){await app.register(staticPlugin,{root:web});app.setNotFoundHandler((req,reply)=>req.url.startsWith('/api/')?reply.code(404).send({message:'接口不存在'}):reply.sendFile('index.html'));}
 return app;
}
