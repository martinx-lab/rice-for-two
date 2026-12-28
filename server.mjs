import {createServer} from 'node:http';
import {createHash,createHmac,randomBytes,randomUUID,timingSafeEqual} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';
import {z} from 'zod';
import {DiaryAIError,seal,unseal,verify,recognize} from './build/ai.mjs';
import {cloudStore} from './store.mjs';
const date=z.string().date(), metric=z.number().finite().min(0).max(9999);
const person=z.object({name:z.string().trim().min(1).max(12),k:metric,p:metric,c:metric.optional(),f:metric.optional()});
const food=z.object({name:z.string().trim().min(1).max(40),unit:z.string().max(24),k:metric,p:metric,c:metric,f:metric,q:z.number().positive().max(30)});
const cmd=z.discriminatedUnion('op',[
 z.object({op:z.literal('owner'),code:z.string().min(20).max(128)}),
 z.object({op:z.literal('join'),code:z.string().regex(/^[0-9A-F]{16}$/)}),
 z.object({op:z.literal('invite')}),z.object({op:z.literal('revoke')}),
 z.object({op:z.literal('profile'),profile:person}),
 z.object({op:z.literal('remove'),id:z.string().uuid()}),
 z.object({op:z.literal('save'),id:z.string().uuid().optional(),day:date,slot:z.number().int().min(0).max(3),foods:z.array(food).min(1).max(32)}),
 z.object({op:z.literal('key'),value:z.string().trim().regex(/^sk-[A-Za-z0-9_-]{12,240}$/)}),
 z.object({op:z.literal('unset')}),
 z.object({op:z.literal('analyze'),text:z.string().trim().max(500),image:z.string().max(2400000).regex(/^data:image\/jpeg;base64,\/9j\/[a-zA-Z0-9+/]+=*$/).optional()})
]);
const hash=s=>createHash('sha256').update(s).digest('hex'), equal=(a,b)=>typeof a==='string'&&typeof b==='string'&&timingSafeEqual(Buffer.from(hash(a),'hex'),Buffer.from(hash(b),'hex'));
const cookie=k=>'__Host-rice='+k+'; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=31536000';
class Fail extends Error{constructor(message,status=400){super(message);this.status=status;}}
const fail=(message,status)=>{throw new Fail(message,status)};
const configId='config', defaultCfg=()=>({kind:'config',profiles:[{name:'食堂搭子',k:0,p:0},{name:'外卖搭子',k:0,p:0}],partnerHash:null,invitation:null,until:0,wrapped:null,aiDay:'',aiCalls:0,lastCall:0});
const html='<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="apple-mobile-web-app-capable" content="yes"><meta name="theme-color" content="#f9f6ed"><link rel="icon" href="/favicon.svg"><link rel="apple-touch-icon" href="/favicon.svg"><link rel="stylesheet" href="/app.css"><title>饭搭子</title></head><body><div id="root"></div><script type="module" src="/app.js"></script></body></html>';
const staticFiles={'/app.css':'text/css','/app.js':'text/javascript','/meal.svg':'image/svg+xml','/favicon.svg':'image/svg+xml'};
export function makeServer(store,{ownerCode,wrapKey,origin}){
 if(typeof ownerCode!=='string'||ownerCode.length<20)throw new Error('RICE_OWNER_CODE must be random and at least 20 characters');
 if(wrapKey&&Buffer.from(wrapKey,'base64').length!==32)throw new Error('DIARY_KEY_WRAP must be a base64-encoded 32-byte key');
 const master=createHmac('sha256',ownerCode).update('rice-owner-cookie-v1').digest('hex');
 const identity=(token,cfg)=>!cfg||!token?-1:equal(token,master)?0:cfg.partnerHash&&equal(hash(token),cfg.partnerHash)?1:-1;
 const tokenOf=req=>(req.headers.cookie||'').match(/(?:^|;\s*)__Host-rice=([0-9a-f]{64})(?:;|$)/)?.[1]||'';
 function auth(t,c){const p=identity(t,c);if(p<0)fail('请重新登录或配对',401);return p;}
 const refreshDate=()=>new Date(Date.now()+28800000).toISOString().slice(0,10);
 return createServer(async(req,res)=>{
  res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('Referrer-Policy','no-referrer');
  res.setHeader('X-Frame-Options','DENY');
  res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self'; frame-ancestors 'none'; form-action 'self'; base-uri 'none'");
  const send=(obj,status=200,key)=>{res.statusCode=status;res.setHeader('Cache-Control','private, no-store');res.setHeader('Content-Type','application/json; charset=utf-8');if(key)res.setHeader('Set-Cookie',cookie(key));res.end(JSON.stringify(obj));};
  try{
   const u=new URL(req.url,'http://localhost'), p=u.pathname, t=tokenOf(req);
   if(req.method==='GET'&&p==='/healthz')return send({ok:true});
   if(req.method==='GET'&&p==='/'){res.setHeader('Cache-Control','no-store');res.setHeader('Content-Type','text/html; charset=utf-8');return res.end(html);}
   if(req.method==='GET'&&Object.hasOwn(staticFiles,p)){res.setHeader('Content-Type',staticFiles[p]);res.setHeader('Cache-Control','public,max-age=300');return res.end(await readFile(new URL('./build'+p,import.meta.url)));}
   if(p!=='/api')return send({error:'不存在'},404);
   if(req.method==='GET'){
    const cfg=await store.get(configId), me=identity(t,cfg);if(me<0)return send({login:false});
    const end=date.safeParse(u.searchParams.get('day'));if(!end.success)fail('日期不正确');
    const start=new Date(Date.parse(end.data)-6*86400000).toISOString().slice(0,10);
    const records=(await store.list(start,end.data)).map(({kind,_id,...r})=>r);
    return send({me,profiles:cfg.profiles,paired:!!cfg.partnerHash,ai:!!cfg.wrapped,ready:!!wrapKey,records});
   }
   if(req.method!=='POST')return send({error:'不支持'},405);
   if(!req.headers['content-type']?.startsWith('application/json')||req.headers['x-diary']!=='1'||req.headers['sec-fetch-site']==='cross-site'||(origin&&req.headers.origin!==origin))fail('请从日记页面操作',403);
   let size=0;const chunks=[];
   if(Number(req.headers['content-length'])>2410000)fail('图片太大');
   for await(const chunk of req){size+=chunk.length;if(size>2410000)fail('图片太大');chunks.push(chunk);}
   let data;try{data=JSON.parse(Buffer.concat(chunks).toString());}catch{fail('输入无效');}
   const parsed=cmd.safeParse(data);if(!parsed.success)fail('请检查输入格式、份量或图片大小');
   const v=parsed.data;
   if(v.op==='owner'){
    if(!equal(v.code,ownerCode))fail('管理码不正确',401);
    // Production requires the config doc to be seeded during deployment.
    await store.tx(async tx=>{if(!await tx.get(configId))await tx.set(configId,defaultCfg());});
    return send({ok:true},200,master);
   }
   if(v.op==='join'){
    const key=randomBytes(32).toString('hex');
    await store.tx(async tx=>{const cfg=await tx.get(configId);if(identity(t,cfg)>=0)fail('请在另一台设备配对');if(!cfg||!cfg.invitation||!equal(cfg.invitation,hash(v.code))||cfg.until<Date.now())fail('配对码不正确或已过期');
     cfg.partnerHash=hash(key);cfg.invitation=null;cfg.until=0;await tx.set(configId,cfg);});
    return send({ok:true},200,key);
   }
   if(v.op==='key'){
    const cfg=await store.get(configId);if(auth(t,cfg)!==0)fail('仅创建者可以管理密钥',403);if(!wrapKey)fail('服务端暂未就绪',503);
    await verify(v.value);const encrypted=await seal(wrapKey,configId,v.value);
    await store.tx(async tx=>{const c=await tx.get(configId);if(auth(t,c)!==0)fail('仅创建者可以管理密钥',403);c.wrapped=encrypted;await tx.set(configId,c);});
    return send({ok:true});
   }
   if(v.op==='analyze'){
    if(!v.text&&!v.image)fail('请填写餐食或选择照片');if(!wrapKey)fail('服务端暂未就绪',503);
    const wrapped=await store.tx(async tx=>{const c=await tx.get(configId);auth(t,c);if(!c.wrapped)fail('请先由创建者配置 DeepSeek 密钥',409);
     const today=refreshDate(),now=Date.now();if(c.aiDay!==today){c.aiDay=today;c.aiCalls=0;}if(c.aiCalls>=12)fail('今日已用完12次识别',429);if(c.lastCall>now-3000)fail('请稍等几秒再试',429);
     c.aiCalls++;c.lastCall=now;await tx.set(configId,c);return c.wrapped;});
    return send(await recognize(await unseal(wrapKey,configId,wrapped),v.text,v.image));
   }
   const result=await store.tx(async tx=>{
    const c=await tx.get(configId), me=auth(t,c);
    if(['invite','revoke','unset'].includes(v.op)&&me!==0)fail('仅创建者可以管理配对和密钥',403);
    if(v.op==='invite'){const code=randomBytes(8).toString('hex').toUpperCase();c.invitation=hash(code);c.until=Date.now()+1800000;await tx.set(configId,c);return {code};}
    if(v.op==='revoke'){c.partnerHash=null;c.invitation=null;c.until=0;await tx.set(configId,c);}
    if(v.op==='unset'){c.wrapped=null;await tx.set(configId,c);}
    if(v.op==='profile'){c.profiles[me]=v.profile;await tx.set(configId,c);}
    if(v.op==='remove'||v.op==='save'){
      const id=v.id||randomUUID(),doc='m_'+id;
      if(v.op==='save'&&v.day>refreshDate())fail('不能记录未来餐食');
      const existing=v.id?await tx.get(doc):null;
      if(v.id&&(!existing||existing.person!==me))fail('记录不存在或不可修改',403);
      if(v.op==='remove')await tx.remove(doc);
      else await tx.set(doc,{kind:'meal',id,person:me,at:existing?.at??Date.now(),day:v.day,slot:v.slot,foods:v.foods});
    }
    return {ok:true};
   });
   return send(result);
  }catch(e){if(e instanceof Fail)return send({error:e.message},e.status);if(e instanceof DiaryAIError)return send({error:e.message},502);console.error('Request failed',e?.name||'Error');if(!res.headersSent)return send({error:'服务暂时不可用，请稍后再试'},503);res.end();}
 });
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 makeServer(cloudStore(process.env.RICE_DB_ENV),{ownerCode:process.env.RICE_OWNER_CODE,wrapKey:process.env.DIARY_KEY_WRAP,origin:process.env.RICE_PUBLIC_ORIGIN}).listen(Number(process.env.PORT||3000),'0.0.0.0');
}
