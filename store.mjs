export function cloudStore(envId,apiKey=process.env.RICE_DB_KEY,fetcher=fetch){
 if(!/^[a-z0-9-]{3,80}$/.test(envId||'')||typeof apiKey!=='string'||!apiKey)throw new Error('Missing CloudBase environment or server API key');
 const base='https://'+envId+'.api.tcloudbasegateway.com/v1/rdb/rest/';
 async function req(path,method='GET',body){
  const r=await fetcher(base+path,{method,headers:{Authorization:'Bearer '+apiKey,'Content-Type':'application/json',Accept:'application/json'},...body===undefined?{}:{body:JSON.stringify(body)},redirect:'error',signal:AbortSignal.timeout(10000)});
  if(!r.ok)throw new Error('CloudBase PostgreSQL HTTP '+r.status);
  return r.json();
 }
 async function get(id){
  const rows=await req('rice_docs?select=data&id=eq.'+encodeURIComponent(id)+'&limit=1');
  if(!Array.isArray(rows))throw new Error('Invalid storage response');
  return rows[0]?.data??null;
 }
 return {get,
  async tx(fn){
   for(let retry=0;retry<5;retry++){
    const rows=await req('rice_revision?select=rev&id=eq.1&limit=1');
    const rev=rows[0]?.rev;if(!Number.isSafeInteger(rev)||rev<0)throw new Error('Missing database revision');
    const changes=new Map(),observed=new Map();
    const tx={async get(id){if(changes.has(id))return structuredClone(changes.get(id));if(!observed.has(id))observed.set(id,await get(id));return structuredClone(observed.get(id));},async set(id,data){changes.set(id,structuredClone(data));},async remove(id){changes.set(id,null);}};
    const result=await fn(tx);
    if(!changes.size)return result;
    const committed=await req('rpc/rice_commit','POST',{expected:rev,changes:Object.fromEntries(changes)});
    if(committed===true)return result;
    if(committed!==false)throw new Error('Invalid commit response');
    await new Promise(r=>setTimeout(r,20+Math.random()*100));
   }
   throw new Error('Concurrent database change, please retry');
  },
  async listExercises(start,end,space){
   if(space!=='legacy'&&!/^[0-9a-f-]{36}$/.test(space||''))throw new Error('Invalid space');
   const prefix='x_'+space+'_';let items=[];
   for(let offset=0;offset<2000;offset+=100){
    const rows=await req('rice_docs?select=data&id=like.'+encodeURIComponent(prefix+'*')+'&data->>exerciseDay=gte.'+start+'&data->>exerciseDay=lte.'+end+'&order=id.asc&limit=100&offset='+offset);
    if(!Array.isArray(rows))throw new Error('Invalid exercise response');
    items.push(...rows.map(x=>x.data));if(rows.length<100)return items.sort((a,b)=>a.at-b.at);
   }
   throw new Error('Too many exercise records');
  },
  async list(start,end,space){
   if(space!=='legacy'&&!/^[0-9a-f-]{36}$/.test(space||''))throw new Error('Invalid space');
   const prefix=space==='legacy'?'m_':'s_'+space+'_m_';
   let items=[];
   for(let offset=0;offset<2000;offset+=100){
    const rows=await req('rice_docs?select=data&id=like.'+encodeURIComponent(prefix+'*')+'&day=gte.'+start+'&day=lte.'+end+'&order=id.asc&limit=100&offset='+offset);
    if(!Array.isArray(rows))throw new Error('Invalid records response');
    items.push(...rows.map(x=>x.data));
    if(rows.length<100)return items.sort((a,b)=>a.at-b.at);
   }
   throw new Error('Too many records');
  }
 };
}
