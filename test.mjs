import test from 'node:test';
import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {makeServer} from './server.mjs';
function memory(){
 let docs=new Map(), chain=Promise.resolve();
 const get=async id=>structuredClone(docs.get(id)||null);
 return {get,async list(a,b){return [...docs.values()].filter(x=>x.kind==='meal'&&x.day>=a&&x.day<=b).map(x=>structuredClone(x));},
 tx(fn){const run=chain.then(async()=>{const copy=structuredClone(docs);const out=await fn({get:async id=>structuredClone(copy.get(id)||null),set:async(id,d)=>copy.set(id,structuredClone(d)),remove:async id=>copy.delete(id)});docs=copy;return out;});chain=run.catch(()=>{});return run;}};
}
test('two devices, shared meals, isolated writes, single-use pairing and revoke',async()=>{
 const ownerCode=randomBytes(24).toString('hex'),server=makeServer(memory(),{ownerCode,wrapKey:randomBytes(32).toString('base64')});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 try{
  const url='http://127.0.0.1:'+server.address().port,day=new Date(Date.now()+28800000).toISOString().slice(0,10);
  const api=async(body,cookie='',headers={})=>{const r=await fetch(url+'/api?day='+day,{method:body?'POST':'GET',headers:{cookie,...body&&{'content-type':'application/json','x-diary':'1'},...headers},...body&&{body:JSON.stringify(body)}});return {s:r.status,j:await r.json(),cookie:r.headers.get('set-cookie')?.split(';')[0]};};
  assert.equal((await fetch(url+'/')).status,200);
  assert.deepEqual((await api()).j,{login:false});
  assert.equal((await api({op:'owner',code:'not-the-real-code-123456789'})).s,401);
  const a=(await api({op:'owner',code:ownerCode})).cookie;assert.ok(a);
  assert.equal((await api(null,a)).j.me,0);
  const {code}=(await api({op:'invite'},a)).j;assert.match(code,/^[A-F0-9]{16}$/);
  const b=(await api({op:'join',code})).cookie;assert.ok(b);
  assert.equal((await api({op:'join',code})).s,400);assert.equal((await api(null,b)).j.me,1);
  const meal={op:'save',day,slot:1,foods:[{name:'测试米饭',unit:'1份',k:200,p:5,c:40,f:1,q:1}]};
  assert.equal((await api(meal)).s,401);assert.equal((await api(meal,a)).s,200);assert.equal((await api(meal,b)).s,200);
  const rows=(await api(null,b)).j.records;assert.equal(rows.length,2);
  const mine=rows.find(r=>r.person===0),theirs=rows.find(r=>r.person===1);
  assert.equal((await api({...meal,id:mine.id},b)).s,403);
  assert.equal((await api({op:'remove',id:theirs.id},a)).s,403);
  assert.equal((await api({...meal,id:theirs.id,slot:2},b)).s,200);
  assert.equal((await api({op:'profile',profile:{name:'测试搭子',k:1700,p:70}},b)).s,200);
  assert.equal((await api(null,a)).j.profiles[1].name,'测试搭子');
  assert.equal((await api({op:'analyze',text:'米饭'},a)).s,409);
  assert.equal((await api({op:'invite'},b)).s,403);
  assert.equal((await api(meal,b,{'sec-fetch-site':'cross-site'})).s,403);
  assert.equal((await api({op:'revoke'},a)).s,200);
  assert.deepEqual((await api(null,b)).j,{login:false});
  assert.equal((await api(meal,b)).s,401);
  assert.equal((await api(null,a)).j.records.length,2);
 }finally{server.closeAllConnections();await new Promise(r=>server.close(r));}
});
