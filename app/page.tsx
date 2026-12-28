"use client"
import {useState,useEffect,useRef} from 'react'
import Smart from './Smart'
import Goals from './Goals'
import {Sparkles,KeyRound,Heart, CalendarDays, X, Plus, Minus, Copy, Pencil, Settings2, Check, Coffee, Sun, Moon, Apple, Utensils, Send, Users, ChartColumn, Trash2, Search, BookOpen, LockKeyhole, ChevronLeft, ChevronRight} from 'lucide-react'
import {type Food,type Meal,type Diary,sum,shift,today,one,library,groups} from "./food"

type State=Diary|{login:boolean}
const slots=['早餐','午餐','晚餐','加餐'], icons=[Coffee,Sun,Moon,Apple]
const defaultSlot=()=>{const h=new Date().getHours();return h<10?0:h<15?1:h<21?2:3}
const blank={name:'',unit:'1份',k:0,p:0,c:0,f:0,q:1}
const nutrients={k:'热量',p:'蛋白质',c:'碳水',f:'脂肪'} as const
const metrics=Object.keys(nutrients) as (keyof typeof nutrients)[]
function shown(day:string){return +day.slice(5,7)+'月'+ +day.slice(8)+'日'}
function request(day:string):Promise<State>
function request(day:string,body:object):Promise<{code?:string}>
async function request(day:string,body?:object):Promise<State|{code?:string}>{
 const r=await fetch('/api?day='+day,body?{method:'POST',headers:{'content-type':'application/json','x-diary':'1'},body:JSON.stringify(body)}:{cache:'no-store'})
 if(r.headers.get('content-type')?.includes('json')){
  const json=await r.json() as (State|{code?:string}) & {error?:string}
  if(!r.ok)throw Error(json.error||'同步失败，请稍后重试')
  return json
 }
 throw Error("暂时连接不上，请刷新再试")
}
function Sheet({title,close,children}:{title:string,close:()=>void,children:React.ReactNode}){
 const ref=useRef<HTMLDialogElement>(null)
 useEffect(()=>{const el=ref.current!;el.showModal();return ()=>el.close()},[])
 return <dialog ref={ref} onCancel={e=>{e.preventDefault();close()}} aria-label={title}>
 <header className="between"><h2>{title}</h2><button className="icon" onClick={close} aria-label="关闭"><X/></button></header>{children}</dialog>
}
function Logo(){return <div className="brand"><img src="/favicon.svg" alt="" width="36" height="36"/>饭搭子</div>}
function Home(){
 const [day,setDay]=useState(''),[data,setData]=useState<State>(),[panel,setPanel]=useState(''),[err,setErr]=useState(''),[busy,setBusy]=useState(false)
 const [ownerCode,setOwnerCode]=useState(''),[code,setCode]=useState(''),[invite,setInvite]=useState(''),[active,setActive]=useState(-1),[week,setWeek]=useState(false)
 const [aiNote,setAiNote]=useState(''),[changing,setChanging]=useState(-1)
 const [foods,setFoods]=useState<Food[]>([]),[slot,setSlot]=useState(0),[edit,setEdit]=useState(''),[cat,setCat]=useState(0),[word,setWord]=useState(''),[custom,setCustom]=useState<Food|null>(null),[target,setTarget]=useState(''),[notice,setNotice]=useState('')
 const seq=useRef(0),locking=useRef(false)
 function message(t:string){setNotice(t);setTimeout(()=>setNotice(''),2400)}
 async function refresh(d:string){
 const n=++seq.current
 try{
 const s=await request(d)
 if(n===seq.current){setData(s);setErr('')}
 }catch{if(n===seq.current)setErr('同步失败，请检查网络后重试。')}
 }
 useEffect(()=>{
 setDay(today())
 const key=location.hash.slice(1)
 if(/^[0-9A-F]{16}$/.test(key)){setCode(key);history.replaceState(null,'',location.pathname)}
 },[])
 useEffect(()=>{
 if(!day)return
 refresh(day)
 const poll=()=>{if(!document.hidden&&!locking.current)refresh(day)}
 const timer=setInterval(poll,120000);document.addEventListener('visibilitychange',poll)
 return ()=>{clearInterval(timer);document.removeEventListener('visibilitychange',poll)}
 },[day])
 const diary=data&&'me' in data?data:null
 const mine=diary?.me??0,who=active<0?mine:active
 const profiles=diary?.profiles||[],records=diary?.records||[]
 function close(){if(!locking.current){setPanel('');setErr('');setInvite('')}}
 async function act(body:{op:string,[key:string]:unknown},note=''){
 if(locking.current)return
 locking.current=true;setBusy(true);setErr('');seq.current++
 try{
 const r=await request(day,body)
 if(r.code){setInvite(r.code);return}
 setPanel('');setInvite('');setActive(-1)
 if(body.op==='save'){setDay(target);setWeek(false)}
 if(note)message(note)
 await refresh(body.op==='save'?target:day)
 }catch(e){setErr(e instanceof Error?e.message:'网络异常，请重试')}
 finally{locking.current=false;setBusy(false)}
 }
 const alert=err?<div className="error" role="alert">{err}</div>:null
 const normalized=code.replace(/[\s-]/g,'').toUpperCase()
 if(!diary)return <main className="cover">
 <section className="intro"><Logo/><div className="hero"><img src="/meal.svg" alt="一碗米饭和一盒外卖"/><h1>两个人的饮食日记</h1><p>食堂也好，外卖也好。<br/>记下每一餐，看看各自吃了多少。</p></div>
 <div className="tags"><span><Utensils size={16}/>按份记餐</span><span><ChartColumn size={16}/>营养趋势</span><span><Heart size={16}/>双人共享</span></div></section>
 <section className="start"><div>
 <h2>{code?'加入双人日记':'开始记餐'}</h2>
 {data&&'login' in data&&!code&&<>
 <p>创建者凭私密管理码登录，搭子只需一次配对。</p>
 <form onSubmit={e=>{e.preventDefault();act({op:'owner',code:ownerCode.trim()})}}>
 <input type="password" aria-label="创建者管理码" placeholder="输入创建者管理码" autoComplete="current-password" maxLength={128} value={ownerCode} onChange={e=>setOwnerCode(e.target.value)}/>
 <button className="primary" disabled={busy||!ownerCode.trim()}><BookOpen/>登录并打开日记</button>
 </form>
 <div className="divider">已有配对码</div></>}
 {!data&&!code&&!err?<p>正在打开日记…</p>:<>
 <form onSubmit={e=>{e.preventDefault();act({op:'join',code:normalized})}}>
 <input aria-label="配对码" placeholder="输入或粘贴 16 位配对码" autoComplete="off" value={code} onChange={e=>setCode(e.target.value)} maxLength={28}/>
 <button className={code?'primary':'soft'} disabled={!/^[A-F0-9]{16}$/.test(normalized)||busy}><Users/>加入日记</button></form>
 <p className="small">{code?'加入后，你们能互看饮食和目标。请使用 Safari 常规浏览。':'加入无需注册任何账号。'}</p>
 {code&&<button className="link" onClick={()=>setCode('')}>返回首页</button>}</>}
 {alert}{err&&<button className="link" onClick={()=>refresh(day)}>重试</button>}</div>
 <small><LockKeyhole size={15}/>配对后共享，各自编辑自己的记录</small></section></main>
 const self=profiles[mine],selected=profiles[who]
 const by=(d:string,i=who)=>records.filter(r=>r.person===i&&r.day===d)
 const totals=(d:string,i=who)=>sum(by(d,i).flatMap(r=>r.foods))
 const daily=totals(day)
 const days=Array.from({length:7},(_,i)=>shift(day,i-6))
 const valid=days.filter(d=>by(d).length),avg=(key:'k'|'p')=>one(valid.reduce((n,d)=>n+totals(d)[key],0)/(valid.length||1))
 const max=Math.max(...days.map(d=>totals(d).k),1)
 function compose(index=defaultSlot(),r?:Meal,copy=false){
 setAiNote('');setChanging(-1);setFoods(r?.foods??[]);setEdit(copy?'':r?.id||'');setSlot(index);setWord('');setCat(mine);setCustom(null);setPanel('meal');setTarget(copy?today():day);setErr('')
 }
 function setQ(idx:number,q:number){setFoods(foods.map((f,i)=>i===idx?{...f,q}:f))}
 function add(f:Food){const i=foods.findIndex(x=>x.name===f.name&&x.unit===f.unit&&metrics.every(k=>x[k]===f[k]));if(i<0)setFoods([...foods,f]);else setQ(i,Math.min(30,foods[i].q+1))}
 const recent=records.filter(x=>x.person===mine).reverse().flatMap(x=>x.foods).filter((x,i,a)=>a.findIndex(y=>x.name===y.name)===i).map(f=>({...f,q:1}))
 const all=[...library.flat(),...recent]
 const choices=word.trim()?all.filter((f,i)=>f.name.includes(word.trim())&&all.findIndex(x=>x.name===f.name&&x.unit===f.unit)===i):cat===5?recent:cat===0?[library[2][0],...library[0]]:library[cat]
 const subtotal=sum(foods)
 const shareLink=typeof window==='undefined'?'':location.origin+'/#'+invite
 const share=async()=>{try{await navigator.clipboard.writeText(shareLink);message('配对链接已复制')}catch{setErr('可长按配对码复制，发给对方。')}}
 return <main className="diary">
 <header className="between top"><Logo/><div className="row">
 <button className="chip" onClick={()=>setPanel('pair')}><Users size={18}/>{diary.paired?'已配对':'配对'}</button>
 <button className="icon" aria-label="个人设置" onClick={()=>{setPanel('settings')}}><Settings2/></button></div></header>
 {alert&&!panel&&alert}{notice&&!panel&&<aside>{notice}</aside>}
 <div className="dates between"><div className="row">
 <button aria-label="前一天" className="icon" onClick={()=>setDay(shift(day,-1))}><ChevronLeft/></button>
 <label className="date">{day===today()?'今天 · ':''}{shown(day)} <CalendarDays size={17}/><input aria-label="选择日期" type="date" value={day} max={today()} onChange={e=>{if(e.target.value&&e.target.value<=today())setDay(e.target.value)}}/></label>
 <button aria-label="后一天" className="icon" disabled={day>=today()} onClick={()=>setDay(shift(day,1))}><ChevronRight/></button></div>
 <button className="chip" onClick={()=>setWeek(!week)}>{week?<BookOpen size={17}/>:<ChartColumn size={17}/>}{week?'日记':'近 7 天'}</button></div>
 <div className="columns"><div>
 <section className="summary"><div className="tabs">{[mine,1-mine].map(i=><button key={i} className={i===who?'on':''} onClick={()=>setActive(i)}>{i===mine?'我':profiles[i].name}</button>)}</div>
 <div className="energy"><div><label>摄入热量 · 千卡</label><h1>{Math.round(daily.k)}{selected.k>0&&<small> / {selected.k}</small>}</h1>
 {selected.k>0?<small>{daily.k>selected.k?'超出目标 ':'距目标 '}{Math.abs(Math.round(selected.k-daily.k))} 千卡</small>:mine===who?<button className="link" onClick={()=>{setPanel('settings')}}>设置个人目标</button>:<small>尚未设目标</small>}</div><img src="/meal.svg" alt=""/></div>
 <div className="nutri">{metrics.slice(1).map(k=><div key={k}><label>{nutrients[k]}</label><strong>{one(daily[k])}<small> g</small></strong><small>{selected[k]?'目标 '+selected[k]+' g':''}</small></div>)}</div>
 </section>
 <div className="two add"><button className="primary" onClick={()=>setPanel('smart')}><Sparkles size={19}/>AI 记餐</button>
 <button className="soft" onClick={()=>compose()}><Plus size={19}/>手动记录</button></div>
 <p className="small">按份量估算，食堂打菜量和外卖用油会影响结果。</p>
 </div>
 {week?<section className="card trend"><h2>近 7 天</h2><p>截至 {shown(day)}，有记录的 {valid.length} 天</p>
 <div className="graph">{days.map(d=><button key={d} onClick={()=>{setWeek(false);setDay(d)}}><small>{by(d).length?Math.round(totals(d).k):'–'}</small><b style={{height:Math.max(3,totals(d).k/max*125)}}/><small>{+d.slice(-2)}日</small></button>)}</div>
 <h3>{valid.length?'日均 '+Math.round(avg('k'))+' 千卡 · 蛋白质 '+avg('p')+' g':'还没有记录'}</h3>
 <p className="small">只统计有记录的天数。点日期看当天吃了什么。</p></section>:
 <div className="entries"><h2>{day===today()?'今天':shown(day)}吃了什么</h2>
 {slots.map((s,i)=>{const items=by(day).filter(r=>r.slot===i),Icon=icons[i];return <section className="card" key={s}>
 <div className="between"><h3><Icon size={21}/>{s}</h3><div className="row">{items.length?<small>{Math.round(sum(items.flatMap(r=>r.foods)).k)} 千卡</small>:<small>还没记录</small>}{who===mine&&<button className="icon" aria-label={'添加'+s} onClick={()=>compose(i)}><Plus size={20}/></button>}</div></div>
 {items.map(r=><article key={r.id}>{r.foods.map((f,j)=><div key={j} className="between line"><div>{f.name}<small>{f.unit} × {f.q}</small></div><div>{Math.round(f.k*f.q)} 千卡<small>蛋白质 {one(f.p*f.q)} g</small></div></div>)}
 <div className="row actions"><button className="link" onClick={()=>compose(i,r,true)}><Copy size={15}/>{who===mine?'再记一次':'复制到我这里'}</button>
 {who===mine&&<button className="link" onClick={()=>compose(i,r)}><Pencil size={15}/>编辑</button>}</div></article>)}
 </section>})}
 {who!==mine&&!diary.paired&&<button className="soft" onClick={()=>setPanel('pair')}>查看配对方式</button>}</div>}
 </div>

 {panel==='pair'&&<Sheet title="两个人一起记" close={close}>
 <div className="inside"><h3><Users/>{profiles[0].name} 和 {profiles[1].name}</h3>
 <p>你们能互看餐食、营养统计和目标，只能编辑自己的记录。</p>
 {mine===0?<>{diary.paired&&<p>已配对。对方换设备后，用新配对码重新加入即可。新设备加入时，旧设备会退出。</p>}
 {invite&&<div className="code"><small>30 分钟内有效 · 仅用一次</small><strong>{invite.match(/.{4}/g)?.join(' ')}</strong><button className="primary" onClick={share}><Copy size={18}/>复制配对链接</button>{notice&&<p>{notice}</p>}</div>}
 <p>把链接私发给对方，用 Safari 打开并点「加入日记」，也可以在首页输入配对码。请勿转发给其他人。</p>
 <button className={invite?'soft':'primary'} disabled={busy} onClick={()=>act({op:'invite'})}><Send size={18}/>{invite||diary.paired?'重新生成配对码':'生成配对码'}</button>
 {(diary.paired||invite)&&<button className="link danger" onClick={()=>{if(confirm('退出搭子的设备并取消所有待用配对码？双方记录会保留。'))act({op:'revoke'},'配对已取消')}}>取消配对和待用邀请</button>}</>:<p>这台设备已加入。请用同一个浏览器访问，换设备、清理网站数据或切换到主屏幕应用时，可能需要对方重新生成配对码。</p>}
 {alert}</div></Sheet>}
 {panel==='settings'&&<Sheet title="个人设置" close={close}>
 {mine===0&&<button className="keyLink between" onClick={()=>setPanel('key')}><span className="row"><KeyRound size={17}/>DeepSeek 密钥</span><small>{diary.ai?'已连接 · 管理':'去配置'}</small></button>}
 <Goals initial={self} busy={busy} alert={alert} save={p=>act({op:'profile',profile:p},'设置已保存')}/></Sheet>}
 {(panel==='key'||panel==='smart')&&<Sheet key="smart" title={panel==='key'?'AI 设置':'AI 记餐'} close={close}>
 <Smart diary={diary} manage={panel==='key'} onUpdate={()=>refresh(day)} onResult={(result,kind,note)=>{
  compose(kind??defaultSlot());setFoods(result);setAiNote(note||'份量和烹调用油为估计值。')
 }}/></Sheet>}
 {panel==='meal'&&<Sheet key={custom?'details':'review'} title={custom?changing<0?'自定义食物':'修改食物':edit?'编辑餐食':aiNote?'核对 AI 估算':'记我的一餐'} close={()=>custom?setCustom(null):close()}>
 {custom?<form className="inside" onSubmit={e=>{e.preventDefault();if(custom.name.trim()){const next={...custom,name:custom.name.trim()};if(changing<0)add(next);else setFoods(foods.map((f,i)=>i===changing?next:f));setWord('');setCustom(null)}}}>
 <label>食物名<input required maxLength={40} value={custom.name} onChange={e=>setCustom({...custom,name:e.target.value})}/></label>
 <label>一份的大小<input required maxLength={24} value={custom.unit} onChange={e=>setCustom({...custom,unit:e.target.value})}/></label>
 {metrics.map(k=><label key={k}>{nutrients[k]}（{k==='k'?'千卡':'克'}）<input type="number" min={0} max="9999" step="0.1" inputMode="decimal" value={custom[k]||''} placeholder="未填计为 0" onChange={e=>setCustom({...custom,[k]:+e.target.value})}/></label>)}
 <button className="primary">{changing<0?'加到这餐':'确认修改'}</button></form>:<>
 <div className="inside menu">
 <input aria-label="记餐日期" type="date" value={target} max={today()} onChange={e=>setTarget(e.target.value)}/>
 <nav>{slots.map((s,i)=><button key={i} className={slot===i?'on':''} onClick={()=>setSlot(i)}>{s}</button>)}</nav>
 {aiNote&&<div className="hint"><strong>请核对菜名和份量</strong><p className="small">{aiNote} 点菜名可以修改估算值，保存后才会记入日记。</p></div>}
 {foods.map((f,i)=><div className="between portion" key={i}>
 <button className="foodEdit" aria-label={'修改'+f.name} onClick={()=>{setChanging(i);setCustom(f)}}>{f.name} <Pencil size={13}/><small>{f.unit} × {f.q}</small><small>{Math.round(f.k*f.q)} 千卡 · 蛋白质 {one(f.p*f.q)} g</small></button>
 <div className="row"><button className="icon" aria-label="减少四分之一份" onClick={()=>setQ(i,Math.max(0.25,oneHundred(f.q-.25)))}><Minus size={16}/></button>
 <input aria-label={f.name+'份数'} type="number" min=".01" max="30" step=".01" inputMode="decimal" value={f.q||''} onChange={e=>setQ(i,+e.target.value)}/>
 <button className="icon" aria-label="增加四分之一份" onClick={()=>setQ(i,Math.min(30,oneHundred(f.q+.25)))}><Plus size={16}/></button><button className="icon" aria-label="移除食物" onClick={()=>setFoods(foods.filter((_,j)=>i!==j))}><X size={16}/></button></div></div>)}
 {foods.length>0&&<small>每次加减 ¼ 份，也可以直接输入份数。</small>}
 <div className="search"><Search size={18}/><input type="search" placeholder="搜菜名、饮品或主食" aria-label="搜索食物" value={word} onChange={e=>setWord(e.target.value)}/></div>
 <nav>{[...groups,'最近'].map((s,i)=><button key={i} className={!word&&cat===i?'on':''} onClick={()=>{setWord('');setCat(i)}}>{s}</button>)}</nav>
 <div className="between"><small>{word?'搜索结果':cat===1?'含饭套餐不用再加米饭':cat===5?'近 7 天吃过的食物':'按每份估算，可多选'}</small>
 <button className="link" onClick={()=>{setChanging(-1);setCustom({...blank,name:word.slice(0,40)})}}>＋ 自定义</button></div>
 {!choices.length&&<p>没找到？可以搜索其他菜名或自定义。</p>}
 {choices.map((f,i)=>{const count=foods.find(x=>x.name===f.name&&x.unit===f.unit)?.q;return <button key={i} className={'pick between '+(count?'picked':'')} onClick={()=>add(f)}>
 <div>{f.name}<small>{f.unit} · {f.k} 千卡 · 蛋白质 {f.p} g</small></div>
 <span className="row">{count?'× '+count:''}<Plus size={19}/></span></button>})}
 </div>
 <footer>{alert}<div className="between"><div><strong>{Math.round(subtotal.k)} 千卡</strong><small>蛋白质 {one(subtotal.p)} g</small><small>碳水 {one(subtotal.c)} g · 脂肪 {one(subtotal.f)} g</small></div>
 {edit&&<button className="icon danger" aria-label="删除本次记录" onClick={()=>{if(confirm('删除这条餐食记录？'))act({op:'remove',id:edit},'记录已删除')}}><Trash2 size={20}/></button>}
 <button className="primary" disabled={busy||!foods.length||!target||target>today()||foods.some(x=>x.q<=0||x.q>30)} onClick={()=>act({op:'save',id:edit||undefined,day:target,slot,foods},'已记入'+slots[slot])}><Check size={18}/>{busy?'保存中':'保存'+slots[slot]}</button></div></footer></>}
 </Sheet>}
 </main>
}
function oneHundred(n:number){return Math.round(n*100)/100}

import {createRoot} from "react-dom/client"; createRoot(document.getElementById("root")!).render(<Home/>);
