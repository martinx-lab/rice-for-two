import {createServer} from 'node:http';
import {createHash,createHmac,randomBytes,randomUUID,timingSafeEqual,scryptSync} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';
import {z} from 'zod';
import {DiaryAIError,seal,unseal,verify,recognize,recognizeExercise} from './build/ai.mjs';
import {cloudStore} from './store.mjs';
const date=z.string().date(), metric=z.number().finite().min(0).max(9999);
const person=z.object({name:z.string().trim().min(1).max(12),k:metric,p:metric,c:metric.optional(),f:metric.optional()});
const food=z.object({name:z.string().trim().min(1).max(40),unit:z.string().max(24),k:metric,p:metric,c:metric,f:metric,q:z.number().positive().max(30)});
const exercise=z.object({name:z.string().trim().min(1).max(40),minutes:z.number().finite().min(0).max(1440),k:z.number().finite().min(0).max(5000)});
const cmd=z.discriminatedUnion('op',[
 z.object({op:z.literal('owner'),code:z.string().min(20).max(128)}),
 z.object({op:z.literal('join'),code:z.string().regex(/^[0-9A-F]{16}$/)}),
 z.object({op:z.literal('invite')}),z.object({op:z.literal('revoke')}),
 z.object({op:z.literal('login'),username:z.string().trim().regex(/^[a-zA-Z0-9_-]{4,32}$/),password:z.string().min(12).max(128)}),
 z.object({op:z.literal('register'),username:z.string().trim().regex(/^[a-zA-Z0-9_-]{4,32}$/),password:z.string().min(12).max(128),code:z.string().regex(/^[FP][0-9A-F]{32}$/),name:z.string().trim().min(1).max(12)}),
 z.object({op:z.literal('logout')}),
 z.object({op:z.literal('exerciseSave'),id:z.string().uuid().optional(),day:date,items:z.array(exercise).min(1).max(16)}),
 z.object({op:z.literal('exerciseRemove'),id:z.string().uuid()}),
 z.object({op:z.literal('exerciseAnalyze'),image:z.string().max(2400000).regex(/^data:image\/jpeg;base64,\/9j\/[a-zA-Z0-9+/]+=*$/)}),
 z.object({op:z.literal('betaList')}),
 z.object({op:z.literal('betaInvite'),label:z.string().trim().min(1).max(24)}),
 z.object({op:z.literal('betaCancel'),id:z.string().uuid()}),
 z.object({op:z.literal('betaToggle'),id:z.string().uuid(),enabled:z.boolean()}),
 z.object({op:z.literal('restorePartner')}),
 z.object({op:z.literal('profile'),profile:person}),
 z.object({op:z.literal('remove'),id:z.string().uuid()}),
 z.object({op:z.literal('save'),id:z.string().uuid().optional(),day:date,slot:z.number().int().min(0).max(3),foods:z.array(food).min(1).max(32)}),
 z.object({op:z.literal('key'),value:z.string().trim().regex(/^sk-[A-Za-z0-9_-]{12,240}$/)}),
 z.object({op:z.literal('unset')}),
 z.object({op:z.literal('analyze'),text:z.string().trim().max(500),image:z.string().max(2400000).regex(/^data:image\/jpeg;base64,\/9j\/[a-zA-Z0-9+/]+=*$/).optional()})
]);
const hash=s=>createHash('sha256').update(s).digest('hex'), equal=(a,b)=>typeof a==='string'&&typeof b==='string'&&timingSafeEqual(Buffer.from(hash(a),'hex'),Buffer.from(hash(b),'hex'));
const clearCookie='__Host-rice=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0';
const cookie=k=>'__Host-rice='+k+'; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=31536000';
class Fail extends Error{constructor(message,status=400){super(message);this.status=status;}}
const fail=(message,status)=>{throw new Fail(message,status)};
const configId='config', defaultCfg=()=>({kind:'config',profiles:[{name:'食堂搭子',k:0,p:0},{name:'外卖搭子',k:0,p:0}],partnerHash:null,invitation:null,until:0,wrapped:null,aiDay:'',aiCalls:0,lastCall:0});
const html='<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="apple-mobile-web-app-capable" content="yes"><meta name="theme-color" content="#f9f6ed"><link rel="icon" href="/favicon.svg"><link rel="apple-touch-icon" href="/favicon.svg"><link rel="stylesheet" href="/app.css"><title>饭搭子</title></head><body><div id="root"></div><script type="module" src="/app.js"></script></body></html>';
const staticFiles={'/app.css':'text/css','/app.js':'text/javascript','/meal.svg':'image/svg+xml','/favicon.svg':'image/svg+xml'};
export function makeServer(store,{ownerCode,wrapKey,origin,verifyKey=verify,recognizeFood=recognize,recognizeActivity=recognizeExercise}){
 if(typeof ownerCode!=='string'||ownerCode.length<20)throw new Error('RICE_OWNER_CODE must be random and at least 20 characters');
 if(wrapKey&&Buffer.from(wrapKey,'base64').length!==32)throw new Error('DIARY_KEY_WRAP must be a base64-encoded 32-byte key');
 const master=createHmac('sha256',ownerCode).update('rice-owner-cookie-v1').digest('hex');
 const identity=(token,cfg)=>!cfg||!token?-1:equal(token,master)?0:cfg.partnerHash&&equal(hash(token),cfg.partnerHash)?1:-1;
 const legacy='legacy', registryId='beta_admin_v2', maxSpaces=5;
 const configFor=space=>space===legacy?'config':'cfg_'+space;
 const mealFor=(space,id)=>space===legacy?'m_'+id:'s_'+space+'_m_'+id;
 const exerciseFor=(space,id)=>'x_'+space+'_'+id;
 const sessionId=t=>'sess_'+hash(t), accountId=n=>'acct_'+hash(n.toLowerCase()), inviteId=c=>'invite_'+hash(c);
 const randomToken=()=>randomBytes(32).toString('hex');
 const registry=()=>({kind:'beta_registry',spaces:[],pending:[]});
 const cleanPending=r=>{r.pending=r.pending.filter(p=>p.until>Date.now());return r;};
 const pwHash=(pass,salt)=>scryptSync(pass,salt,32,{N:32768,r:8,p:1,maxmem:64*1024*1024}).toString('hex');
 const makeAccount=(username,password,space,me)=>{const salt=randomBytes(16).toString('hex');return {kind:'account',username:username.toLowerCase(),space,me,salt,verifier:pwHash(password,salt),failed:0,lockedUntil:0};};
 // Resolve the space only from the authenticated credential, never from client data.
 async function resolveAuth(reader,t){
  if(!t)return null;
  const old=await reader.get(configId), me=identity(t,old);
  if(me>=0)return {space:legacy,me,cfg:old,cid:configId,admin:me===0,account:null};
  const session=await reader.get(sessionId(t));if(!session||session.until<Date.now())return null;
  const account=await reader.get(session.account);if(!account||account.space!==session.space||account.me!==session.me)return null;
  const cid=configFor(account.space),cfg=await reader.get(cid);
  if(!cfg||cfg.disabled||cfg.members?.[account.me]!==session.account||(account.me===1&&!cfg.partnerEnabled))return null;
  return {space:account.space,me:account.me,cfg,cid,admin:false,account:session.account};
 }
 const requireAuth=async(reader,t)=>{const a=await resolveAuth(reader,t);if(!a)fail('请重新登录或配对',401);return a;};
 const requireAdmin=async(reader,t)=>{const a=await requireAuth(reader,t);if(!a.admin)fail('只有内测管理员可以操作',403);return a;};
 const putSession=async(tx,key,account,aid)=>tx.set(sessionId(key),{kind:'session',account:aid,space:account.space,me:account.me,until:Date.now()+31536000000});
 const throttle=new Map();
 function rate(req,kind,limit,ms){
  const key=kind+':'+(req.socket.remoteAddress||'gateway'),now=Date.now(),old=throttle.get(key);
  if(!old||old.until<now){throttle.set(key,{n:1,until:now+ms});return;}
  if(old.n>=limit)fail('操作过于频繁，请稍后重试',429);old.n++;
 }

 const tokenOf=req=>(req.headers.cookie||'').match(/(?:^|;\s*)__Host-rice=([0-9a-f]{64})(?:;|$)/)?.[1]||'';
 const refreshDate=()=>new Date(Date.now()+28800000).toISOString().slice(0,10);
 return createServer(async(req,res)=>{
  res.setHeader('X-Content-Type-Options','nosniff');
  res.setHeader('Referrer-Policy','no-referrer');
  res.setHeader('X-Frame-Options','DENY');
  res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self'; frame-ancestors 'none'; form-action 'self'; base-uri 'none'");
  const send=(obj,status=200,key)=>{res.statusCode=status;res.setHeader('Cache-Control','private, no-store');res.setHeader('Content-Type','application/json; charset=utf-8');if(key===false)res.setHeader('Set-Cookie',clearCookie);else if(key)res.setHeader('Set-Cookie',cookie(key));res.end(JSON.stringify(obj));};
  try{
   res.setHeader('Strict-Transport-Security','max-age=31536000');
   const u=new URL(req.url,'http://localhost'), p=u.pathname, t=tokenOf(req);
   if(req.method==='GET'&&p==='/healthz')return send({ok:true,version:'2.0-beta'});
   if(req.method==='GET'&&p==='/'){res.setHeader('Cache-Control','no-store');res.setHeader('Content-Type','text/html; charset=utf-8');return res.end(html);}
   if(req.method==='GET'&&Object.hasOwn(staticFiles,p)){res.setHeader('Content-Type',staticFiles[p]);res.setHeader('Cache-Control','public,max-age=300');return res.end(await readFile(new URL('./build'+p,import.meta.url)));}
   if(p!=='/api')return send({error:'不存在'},404);
   if(req.method==='GET'){
    const a=await resolveAuth(store,t);if(!a)return send({login:false});
    const {cfg,me,space,admin}=a;
    const end=date.safeParse(u.searchParams.get('day'));if(!end.success)fail('日期不正确');
    const start=new Date(Date.parse(end.data)-6*86400000).toISOString().slice(0,10);
    const paired=space===legacy?!!cfg.partnerHash:!!cfg.partnerEnabled;
    const shared=space===legacy?cfg:await store.get(configId);
    const records=(await store.list(start,end.data,space))
      .filter(r=>r.kind==='meal'&&(space===legacy?!r.space:r.space===space))
      .filter(r=>paired||r.person===me||space===legacy)
      .map(({kind,_id,space,...r})=>r);
    const exercises=(store.listExercises?await store.listExercises(start,end.data,space):[]).filter(r=>r.kind==='exercise'&&r.space===space).filter(r=>paired||r.person===me||space===legacy).map(({kind,space,exerciseDay,...r})=>({...r,day:exerciseDay}));
    return send({me,profiles:cfg.profiles,paired,ai:!!shared?.wrapped,ready:!!wrapKey,records,exercises,admin,legacy:space===legacy,partnerAssigned:!!cfg.members?.[1]});
   }
   if(req.method!=='POST')return send({error:'不支持'},405);
   if(!req.headers['content-type']?.startsWith('application/json')||req.headers['x-diary']!=='1'||req.headers['sec-fetch-site']==='cross-site'||(origin&&req.headers.origin!==origin))fail('请从日记页面操作',403);
   let size=0;const chunks=[];
   if(Number(req.headers['content-length'])>2410000)fail('图片太大');
   for await(const chunk of req){size+=chunk.length;if(size>2410000)fail('图片太大');chunks.push(chunk);}
   let data;try{data=JSON.parse(Buffer.concat(chunks).toString());}catch{fail('输入无效');}
   const parsed=cmd.safeParse(data);if(!parsed.success){if(data?.op==='login'||data?.op==='register')fail('请检查用户名、至少12位的密码和邀请格式');if(data?.op==='owner')fail('请输入完整的原创建者管理码');if(data?.op==='join')fail('请输入16位原配对码');fail('请检查输入格式、份量或图片大小');}
   const v=parsed.data;
   if(['owner','login','register','join'].includes(v.op))rate(req,'auth',40,60000);
   if(v.op==='owner'){
    if(!equal(v.code,ownerCode))fail('管理码不正确',401);
    await store.tx(async tx=>{if(!await tx.get(configId))await tx.set(configId,defaultCfg());});
    return send({ok:true},200,master);
   }
   if(v.op==='logout'){
    if(t&&!equal(t,master))await store.tx(async tx=>{if(await tx.get(sessionId(t)))await tx.remove(sessionId(t));});
    return send({ok:true},200,false);
   }
   if(v.op==='login'){
    const aid=accountId(v.username),key=randomToken();
    const outcome=await store.tx(async tx=>{
      const a=await tx.get(aid);if(!a||a.lockedUntil>Date.now())return false;
      if(!equal(pwHash(v.password,a.salt),a.verifier)){
       a.failed=(a.failed||0)+1;
       if(a.failed>=5){a.lockedUntil=Date.now()+15*60000;a.failed=0;}
       await tx.set(aid,a);return false;
      }
      const c=await tx.get(configFor(a.space));
      if(!c||c.disabled||c.members?.[a.me]!==aid||(a.me===1&&!c.partnerEnabled))return false;
      a.failed=0;a.lockedUntil=0;await tx.set(aid,a);await putSession(tx,key,a,aid);return true;
    });
    if(!outcome)fail('账号或密码不正确，或账号暂不可用',401);
    return send({ok:true},200,key);
   }
   if(v.op==='register'){
    const aid=accountId(v.username),key=randomToken(),iid=inviteId(v.code),newSpace=randomUUID();
    // The invitation type, expiration, and account uniqueness are checked atomically.
    const draft=makeAccount(v.username,v.password,newSpace,0);
    await store.tx(async tx=>{
      if(await resolveAuth(tx,t))fail('请先退出当前账号，再使用邀请',409);
      if(await tx.get(aid))fail('账号已存在，请更换用户名',409);
      const ticket=await tx.get(iid);
      if(!ticket||ticket.until<Date.now())fail('邀请码无效或已过期');
      if(ticket.type==='friend'&&v.code[0]==='F'){
       const r=cleanPending(await tx.get(registryId)||registry());
       const item=r.pending.find(x=>x.id===ticket.id&&x.invite===iid);
       if(!item||r.spaces.length>=maxSpaces)fail('邀请已失效或名额已满');
       const c={...defaultCfg(),kind:'config',space:newSpace,members:[aid,null],partnerEnabled:false,disabled:false};
       c.profiles[0].name=v.name;
       r.pending=r.pending.filter(x=>x.id!==ticket.id);
       r.spaces.push({id:newSpace,label:item.label,createdAt:Date.now()});
       await tx.set(configFor(newSpace),c);await tx.set(registryId,r);
      }else if(ticket.type==='partner'&&v.code[0]==='P'){
       const c=await tx.get(configFor(ticket.space));
       if(!c||c.disabled||c.members?.[1]||c.partnerInvite!==iid)fail('配对邀请已失效');
       draft.space=ticket.space;draft.me=1;c.members[1]=aid;c.partnerEnabled=true;c.partnerInvite=null;c.profiles[1].name=v.name;
       await tx.set(configFor(ticket.space),c);
      }else fail('邀请码类型不正确');
      await tx.remove(iid);await tx.set(aid,draft);await putSession(tx,key,draft,aid);
    });
    return send({ok:true},200,key);
   }
   if(v.op==='join'){
    const key=randomToken();
    await store.tx(async tx=>{const cfg=await tx.get(configId);if(await resolveAuth(tx,t))fail('请先退出当前账号再配对');if(!cfg||!cfg.invitation||!equal(cfg.invitation,hash(v.code))||cfg.until<Date.now())fail('配对码不正确或已过期');
     cfg.partnerHash=hash(key);cfg.invitation=null;cfg.until=0;await tx.set(configId,cfg);});
    return send({ok:true},200,key);
   }
   if(v.op==='betaList'){
    await requireAdmin(store,t);
    const r=cleanPending(await store.get(registryId)||registry()),spaces=[];
    for(const item of r.spaces){
      const c=await store.get(configFor(item.id));if(!c)continue;
      spaces.push({...item,enabled:!c.disabled,paired:!!c.partnerEnabled,aiCalls:c.aiDay===refreshDate()?c.aiCalls:0});
    }
    return send({spaces,pending:r.pending.map(({id,label,until})=>({id,label,until})),max:maxSpaces});
   }
   if(['betaInvite','betaCancel','betaToggle'].includes(v.op)){
    const result=await store.tx(async tx=>{
      await requireAdmin(tx,t);const r=cleanPending(await tx.get(registryId)||registry());
      if(v.op==='betaInvite'){
       if(r.pending.length+r.spaces.length>=maxSpaces)fail('内测空间名额已满',409);
       const code='F'+randomBytes(16).toString('hex').toUpperCase(),iid=inviteId(code),id=randomUUID(),until=Date.now()+7*86400000;
       r.pending.push({id,label:v.label,invite:iid,until});await tx.set(iid,{kind:'invite',type:'friend',id,until});await tx.set(registryId,r);return {code};
      }
      if(v.op==='betaCancel'){
       const item=r.pending.find(x=>x.id===v.id);if(!item)fail('邀请不存在或已失效',404);
       r.pending=r.pending.filter(x=>x.id!==v.id);await tx.remove(item.invite);await tx.set(registryId,r);
      }
      if(v.op==='betaToggle'){
       if(!r.spaces.some(x=>x.id===v.id))fail('空间不存在',404);
       const cid=configFor(v.id),c=await tx.get(cid);if(!c)fail('空间不存在',404);
       c.disabled=!v.enabled;await tx.set(cid,c);
      }
      return {ok:true};
    });
    return send(result);
   }
   if(v.op==='key'){
    const a=await requireAuth(store,t);if(!a.admin)fail('仅内测管理员可以管理共享密钥',403);if(!wrapKey)fail('服务端暂未就绪',503);
    rate(req,'key',12,60000);await verifyKey(v.value);const encrypted=await seal(wrapKey,a.cid,v.value);
    await store.tx(async tx=>{const b=await requireAuth(tx,t);if(!b.admin||b.cid!==a.cid)fail('仅内测管理员可以管理共享密钥',403);b.cfg.wrapped=encrypted;await tx.set(b.cid,b.cfg);});
    return send({ok:true});
   }
   if(v.op==='analyze'||v.op==='exerciseAnalyze'){
    if(!v.text&&!v.image)fail('请填写餐食或选择照片');if(!wrapKey)fail('服务端暂未就绪',503);
    const {wrapped,cid}=await store.tx(async tx=>{
     const {cfg:c,cid,space}=await requireAuth(tx,t);const shared=space===legacy?c:await tx.get(configId);if(!shared?.wrapped)fail('管理员暂未配置 AI 密钥',409);
     const today=refreshDate(),now=Date.now();if(c.aiDay!==today){c.aiDay=today;c.aiCalls=0;}if(c.aiCalls>=12)fail('今日已用完12次识别',429);if(c.lastCall>now-3000)fail('请稍等几秒再试',429);
     c.aiCalls++;c.lastCall=now;await tx.set(cid,c);return {wrapped:shared.wrapped,cid:configId};
    });
    const key=await unseal(wrapKey,cid,wrapped);
    return send(v.op==='exerciseAnalyze'?await recognizeActivity(key,v.image):await recognizeFood(key,v.text,v.image));
   }
   const result=await store.tx(async tx=>{
    const {cfg:c,me,space,cid}=await requireAuth(tx,t);
    if(['invite','revoke','unset','restorePartner'].includes(v.op)&&me!==0)fail('仅创建者可以管理配对和密钥',403);
    if(v.op==='invite'){
     if(space===legacy){const code=randomBytes(8).toString('hex').toUpperCase();c.invitation=hash(code);c.until=Date.now()+1800000;await tx.set(cid,c);return {code};}
     if(c.members?.[1])fail('已有搭子账号，请使用其原账号登录或恢复配对',409);
     if(c.partnerInvite)await tx.remove(c.partnerInvite);
     const code='P'+randomBytes(16).toString('hex').toUpperCase(),iid=inviteId(code),until=Date.now()+1800000;
     c.partnerInvite=iid;await tx.set(iid,{kind:'invite',type:'partner',space,until});await tx.set(cid,c);return {code};
    }
    if(v.op==='revoke'){
     if(space===legacy){c.partnerHash=null;c.invitation=null;c.until=0;}
     else{if(c.partnerInvite)await tx.remove(c.partnerInvite);c.partnerInvite=null;c.partnerEnabled=false;}
     await tx.set(cid,c);
    }
    if(v.op==='restorePartner'){if(space===legacy||!c.members?.[1])fail('没有可恢复的搭子');c.partnerEnabled=true;await tx.set(cid,c);}
    if(v.op==='unset'){if(space!==legacy||me!==0)fail('仅内测管理员可以管理共享密钥',403);c.wrapped=null;await tx.set(cid,c);}
    if(v.op==='profile'){c.profiles[me]=v.profile;await tx.set(cid,c);}
    if(v.op==='exerciseSave'||v.op==='exerciseRemove'){
     const id=v.id||randomUUID(),doc=exerciseFor(space,id);
     if(v.op==='exerciseSave'&&v.day>refreshDate())fail('不能记录未来运动');
     const existing=v.id?await tx.get(doc):null;
     if(v.id&&(!existing||existing.kind!=='exercise'||existing.person!==me||existing.space!==space))fail('记录不存在或不可修改',403);
     if(v.op==='exerciseRemove')await tx.remove(doc);else await tx.set(doc,{kind:'exercise',space,id,person:me,exerciseDay:v.day,items:v.items,at:existing?.at??Date.now()});
    }
    if(v.op==='remove'||v.op==='save'){
      const id=v.id||randomUUID(),doc=mealFor(space,id);
      if(v.op==='save'&&v.day>refreshDate())fail('不能记录未来餐食');
      const existing=v.id?await tx.get(doc):null;
      if(v.id&&(!existing||existing.person!==me||(space===legacy?!!existing.space:existing.space!==space)))fail('记录不存在或不可修改',403);
      if(v.op==='remove')await tx.remove(doc);
      else await tx.set(doc,{kind:'meal',id,person:me,at:existing?.at??Date.now(),day:v.day,slot:v.slot,foods:v.foods,...space===legacy?{}:{space}});
    }
    return {ok:true};
   });
   return send(result);
  }catch(e){if(e instanceof Fail)return send({error:e.message},e.status);if(e instanceof DiaryAIError)return send({error:e.message},502);console.error('Request failed',e?.name||'Error');if(!res.headersSent)return send({error:'服务暂时不可用，请稍后再试'},503);res.end();}
 });
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 makeServer(cloudStore(process.env.RICE_DB_ENV,process.env.RICE_DB_KEY),{ownerCode:process.env.RICE_OWNER_CODE,wrapKey:process.env.DIARY_KEY_WRAP,origin:process.env.RICE_PUBLIC_ORIGIN}).listen(Number(process.env.PORT||3000),'0.0.0.0');
}
