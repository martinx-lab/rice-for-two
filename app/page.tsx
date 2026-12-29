"use client"
import {useState,useEffect,useRef} from 'react'
import Smart,{compress} from './Smart'
import Goals from './Goals'
import {Sparkles,KeyRound,Heart, CalendarDays, X, Plus, Minus, Copy, Pencil, Settings2, Check, Coffee, Sun, Moon, Apple, Utensils, Send, Users, ChartColumn, Trash2, Search, BookOpen, LockKeyhole, ChevronLeft, ChevronRight, Dumbbell, ImageUp} from 'lucide-react'
import {type Food,type Meal,type Diary,type ExerciseRecord,type ExerciseItem,sum,shift,today,one,library,groups} from "./food"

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
 const [username,setUsername]=useState(''),[password,setPassword]=useState(''),[nickname,setNickname]=useState(''),[loginMode,setLoginMode]=useState<'account'|'legacy'>('account')
 const [ownerCode,setOwnerCode]=useState(''),[code,setCode]=useState(''),[invite,setInvite]=useState(''),[active,setActive]=useState(-1),[week,setWeek]=useState(false)
 const [exerciseEdit,setExerciseEdit]=useState<ExerciseRecord|null>(null),[exerciseAi,setExerciseAi]=useState(false)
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
 if(/^(?:[0-9A-F]{16}|[FP][0-9A-F]{32})$/.test(key)){setCode(key);history.replaceState(null,'',location.pathname)}
 },[])
 useEffect(()=>{
 if(!day)return
 refresh(day)
 const poll=()=>{if(!document.hidden&&!locking.current)refresh(day)}
 const timer=setInterval(poll,120000);document.addEventListener('visibilitychange',poll)
 return ()=>{clearInterval(timer);document.removeEventListener('visibilitychange',poll)}
 },[day])
 const diary=data&&'me' in data?data:null
 const mine=diary?.me??0,who=active<0||!diary?.paired?mine:active
 const profiles=diary?.profiles||[],records=diary?.records||[]
 function close(){if(!locking.current){setPanel('');setErr('');setInvite('')}}
 async function act(body:{op:string,[key:string]:unknown},note=''){
 if(locking.current)return
 locking.current=true;setBusy(true);setErr('');seq.current++
 try{
 const r=await request(day,body)
 if(r.code){setInvite(r.code);return}
 setPanel('');setInvite('');setActive(-1)
 if(['login','register','owner','join','logout'].includes(body.op)){setPassword('');setOwnerCode('');setCode('');setNickname('')}
 if(body.op==='save'){setDay(target);setWeek(false)}
 if(note)message(note)
 await refresh(body.op==='save'?target:day)
 }catch(e){setErr(e instanceof Error?e.message:'网络异常，请重试')}
 finally{locking.current=false;setBusy(false)}
 }
 const alert=err?<div className="error" role="alert">{err}</div>:null
 const normalized=code.replace(/[\s-]/g,'').toUpperCase()
 const newCode=/^[FP][A-F0-9]{32}$/.test(normalized),legacyCode=/^[A-F0-9]{16}$/.test(normalized)
 if(!diary)return <main className="cover">
 <section className="intro"><Logo/><div className="hero"><img src="/meal.svg" alt="一碗米饭和一盒外卖"/><h1>一人也好，两人更好</h1><p>食堂也好，外卖也好。<br/>记下每一餐，看看各自吃了多少。</p></div>
 <div className="tags"><span><Utensils size={16}/>按份记餐</span><span><ChartColumn size={16}/>营养趋势</span><span><Heart size={16}/>双人共享</span></div></section>
 <section className="start"><div>
 <h2>{newCode?(normalized[0]==='F'?'创建我的日记':'加入搭子的日记'):'开始记餐'}</h2>
 {!data&&!code&&!err?<p>正在打开日记…</p>:<>
 {newCode?<form className="inside authForm" onSubmit={e=>{e.preventDefault();act({op:'register',code:normalized,username:username.trim(),password,name:nickname.trim()},'日记已开启')}}>
 <p>仅限好友邀请。已有账号请返回登录。</p>
 <label>昵称<input required maxLength={12} value={nickname} onChange={e=>setNickname(e.target.value)} placeholder="大家怎么叫你"/></label>
 <label>用户名<input required minLength={4} maxLength={32} pattern="[A-Za-z0-9_\-]{4,32}" value={username} onChange={e=>setUsername(e.target.value)} autoComplete="username" autoCapitalize="none" placeholder="4–32位英文字母、数字、下划线或短横线"/></label>
 <label>密码<input required type="password" minLength={12} maxLength={128} value={password} onChange={e=>setPassword(e.target.value)} autoComplete="new-password" placeholder="至少12位，建议独立密码"/></label>
 <small>记住用户名和密码，换手机也能登录。饮食与目标仅在你自己的空间中共享；AI记餐为可选功能。</small>
 <button className="primary" disabled={busy||password.length<12||!nickname.trim()}><BookOpen/>确认并开启</button>
 <button type="button" className="link" onClick={()=>{setCode('');setPassword('')}}>返回登录</button></form>:<>
 {!code&&<><div className="tabs authTabs"><button className={loginMode==='account'?'on':''} onClick={()=>setLoginMode('account')}>好友账号</button><button className={loginMode==='legacy'?'on':''} onClick={()=>setLoginMode('legacy')}>原创建者</button></div>
 {loginMode==='account'?<form className="inside authForm" onSubmit={e=>{e.preventDefault();act({op:'login',username:username.trim(),password})}}>
 <input required aria-label="用户名" autoComplete="username" autoCapitalize="none" placeholder="用户名" value={username} onChange={e=>setUsername(e.target.value)}/>
 <input required type="password" aria-label="密码" placeholder="密码" autoComplete="current-password" value={password} onChange={e=>setPassword(e.target.value)}/>
 <button className="primary" disabled={busy||!username.trim()||!password}><BookOpen/>登录日记</button></form>:
 <form className="inside authForm" onSubmit={e=>{e.preventDefault();act({op:'owner',code:ownerCode.trim()})}}>
 <p>原创建者继续使用原来的管理码。</p><input type="password" aria-label="创建者管理码" placeholder="输入创建者管理码" autoComplete="current-password" maxLength={128} value={ownerCode} onChange={e=>setOwnerCode(e.target.value)}/>
 <button className="primary" disabled={busy||!ownerCode.trim()}><BookOpen/>登录并打开日记</button></form>}
 <div className="divider">已有邀请链接或配对码</div></>}
 <form onSubmit={e=>{e.preventDefault();if(legacyCode)act({op:'join',code:normalized})}}>
 <input aria-label="邀请码或配对码" placeholder="输入邀请码或原16位配对码" autoComplete="off" autoCapitalize="characters" value={code} onChange={e=>setCode(e.target.value)} maxLength={48}/>
 <button className={code?'primary':'soft'} disabled={!legacyCode||busy}><Users/>加入原双人日记</button></form>
 <p className="small">{legacyCode?'原版搭子可以继续用一次性配对码。':'目前仅好友受邀可创建新空间，不开放公开注册。'}</p>
 {code&&<button className="link" onClick={()=>setCode('')}>返回首页</button>}</>}
 </>}
 {alert}{err&&<button className="link" onClick={()=>refresh(day)}>重试</button>}</div>
 <small><LockKeyhole size={15}/>空间独立 · 配对后共享 · 各自编辑自己的记录</small></section></main>
 const self=profiles[mine],selected=profiles[who]
 const by=(d:string,i=who)=>records.filter(r=>r.person===i&&r.day===d)
 const totals=(d:string,i=who)=>sum(by(d,i).flatMap(r=>r.foods))
 const daily=totals(day)
 const exerciseRecords=(diary.exercises||[]).filter(r=>r.day===day&&r.person===who),burn=exerciseRecords.reduce((n,r)=>n+r.items.reduce((x,i)=>x+i.k,0),0)
 function openExercise(ai=false,r:ExerciseRecord|null=null){setExerciseAi(ai);setExerciseEdit(r);setErr('');setPanel('exercise')}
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
 <section className="summary"><div className="tabs">{(diary.paired?[mine,1-mine]:[mine]).map(i=><button key={i} className={i===who?'on':''} onClick={()=>setActive(i)}>{i===mine?'我':profiles[i].name}</button>)}</div>
 <div className="energy"><div><label>摄入热量 · 千卡</label><h1>{Math.round(daily.k)}{selected.k>0&&<small> / {selected.k}</small>}</h1>
 {selected.k>0?<small>{daily.k>selected.k?'超出目标 ':'距目标 '}{Math.abs(Math.round(selected.k-daily.k))} 千卡</small>:mine===who?<button className="link" onClick={()=>{setPanel('settings')}}>设置个人目标</button>:<small>尚未设目标</small>}</div><img src="/meal.svg" alt=""/></div>
 <div className="nutri">{metrics.slice(1).map(k=><div key={k}><label>{nutrients[k]}</label><strong>{one(daily[k])}<small> g</small></strong><small>{selected[k]?'目标 '+selected[k]+' g':''}</small></div>)}</div>
 <div className="activitySummary"><div><small>运动消耗</small><strong>{Math.round(burn)} <small>千卡</small></strong></div><div><small>摄入 − 运动</small><strong>{Math.round(daily.k-burn)} <small>千卡</small></strong></div></div><div className="between activityFoot"><small className="activityHint">仅扣除已记录运动，不是全天能量缺口。</small>{who===mine&&<button className="link" onClick={()=>openExercise(true)}><Dumbbell size={15}/>记运动</button>}</div>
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
 <section className="card exerciseCard"><div className="between"><h3><Dumbbell size={21}/>运动记录</h3><small>{Math.round(burn)} 千卡</small></div>
 {exerciseRecords.length===0&&<p className="small">还没有运动记录。</p>}
 {exerciseRecords.map(r=><article key={r.id}>{r.items.map((i,j)=><div className="between line" key={j}><div>{i.name}<small>{i.minutes?i.minutes+' 分钟':'时长未记录'}</small></div><div>{Math.round(i.k)} 千卡</div></div>)}{who===mine&&<div className="row actions"><button className="link" onClick={()=>openExercise(false,r)}><Pencil size={15}/>编辑</button></div>}</article>)}
 {who===mine&&<div className="two"><button className="soft" onClick={()=>openExercise(true)}><ImageUp size={18}/>AI识别截图</button><button className="soft" onClick={()=>openExercise()}><Plus size={18}/>手动输入</button></div>}
 <small>填写运动活动消耗，不要填全天总消耗。</small></section>
 {who!==mine&&!diary.paired&&<button className="soft" onClick={()=>setPanel('pair')}>查看配对方式</button>}</div>}
 </div>

 {panel==='exercise'&&<Sheet title={exerciseEdit?'编辑运动':'记录运动'} close={close}>
 <ExercisePanel day={day} initial={exerciseEdit} auto={exerciseAi} aiReady={diary.ai} busy={busy} alert={alert} onSave={items=>act({op:'exerciseSave',day,id:exerciseEdit?.id,items},'运动已记录')} onDelete={()=>{if(exerciseEdit&&confirm('删除这条运动记录？'))act({op:'exerciseRemove',id:exerciseEdit.id},'已删除运动记录')}}/></Sheet>}
 {panel==='pair'&&<Sheet title="两个人一起记" close={close}>
 <div className="inside"><h3><Users/>{diary.paired?profiles[0].name+' 和 '+profiles[1].name:'邀请你的饭搭子'}</h3>
 <p>你们能互看餐食、营养统计和目标，只能编辑自己的记录。</p>
 {mine===0?<>{diary.legacy&&diary.paired&&<p>已配对。对方换设备后，用新配对码重新加入即可，新设备加入时旧设备会退出。</p>}
 {!diary.legacy&&diary.partnerAssigned?<>{diary.paired?<p>搭子已有独立账号，换手机直接登录即可。</p>:<p>配对已暂停，可恢复原搭子账号，不会把旧记录转交给新人。</p>}
 {!diary.paired&&<button className="primary" disabled={busy} onClick={()=>act({op:'restorePartner'},'配对已恢复')}>恢复原搭子配对</button>}</>:<>
 {invite&&<div className="code"><small>30 分钟内有效 · 仅用一次</small><strong className="inviteCode">{invite.match(/.{1,4}/g)?.join(' ')}</strong><button className="primary" onClick={share}><Copy size={18}/>复制配对链接</button>{notice&&<p>{notice}</p>}</div>}
 <p>把链接私发给对方，用 Safari 打开{diary.legacy?'并点「加入日记」':'并创建自己的账号'}。请勿转发给其他人。</p>
 <button className={invite?'soft':'primary'} disabled={busy} onClick={()=>act({op:'invite'})}><Send size={18}/>{invite||diary.paired?'重新生成配对码':'生成配对码'}</button></>}
 {(diary.paired||invite)&&<button className="link danger" onClick={()=>{if(confirm('暂停搭子访问并取消待用邀请？双方已有记录保留。'))act({op:'revoke'},'配对已取消')}}>取消配对和待用邀请</button>}</>:<p>{diary.legacy?'这台设备已加入。换设备或清除网站数据后可能需要新配对码。':'配对成功。换设备可以直接登录自己的账号。'}</p>}
 {alert}</div></Sheet>}
 {panel==='settings'&&<Sheet title="个人设置" close={close}>
 {diary.admin&&<button className="keyLink between" onClick={()=>setPanel('key')}><span className="row"><KeyRound size={17}/>DeepSeek 密钥</span><small>{diary.ai?'已连接 · 管理':'去配置'}</small></button>}
 {diary.admin&&<button className="keyLink between" onClick={()=>setPanel('beta')}><span className="row"><Users size={17}/>好友内测管理</span><small>发邀请 · 看用量</small></button>}
 <Goals initial={self} busy={busy} alert={alert} save={p=>act({op:'profile',profile:p},'设置已保存')}/>
 <button className="link" onClick={()=>{if(!diary.legacy||mine===0||confirm('原版搭子退出后可能需要新的配对码，确认退出？'))act({op:'logout'},'已退出登录')}}>退出登录</button></Sheet>}
 {panel==='beta'&&diary.admin&&<Sheet title="好友内测管理" close={close}><BetaManager day={day}/></Sheet>}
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
type ExerciseDraft={name:string,minutes:number|null,k:number|null};
function ExercisePanel({day,initial,auto,aiReady,busy,alert,onSave,onDelete}:{day:string,initial:ExerciseRecord|null,auto:boolean,aiReady:boolean,busy:boolean,alert:React.ReactNode,onSave:(items:ExerciseItem[])=>void,onDelete:()=>void}){
 const empty=():ExerciseDraft=>({name:'',minutes:null,k:null});
 const [items,setItems]=useState<ExerciseDraft[]>(initial?.items||[empty()]),[image,setImage]=useState(''),[err,setErr]=useState(''),[note,setNote]=useState(''),[loading,setLoading]=useState(false),[showAI,setShowAI]=useState(auto);
 const file=useRef<HTMLInputElement>(null)
 const update=(i:number,patch:Partial<ExerciseDraft>)=>setItems(old=>old.map((r,j)=>j===i?{...r,...patch}:r))
 async function upload(f?:File){if(!f)return;setErr('');setLoading(true);try{setImage(await compress(f))}catch(e){setErr(e instanceof Error?e.message:'无法打开图片')}finally{setLoading(false)}}
 async function analyze(){if(!image||loading)return;setLoading(true);setErr('');try{
  const response=await fetch('/api',{method:'POST',headers:{'content-type':'application/json','x-diary':'1'},body:JSON.stringify({op:'exerciseAnalyze',image}),signal:AbortSignal.timeout(60000)});
  const result=await response.json();if(!response.ok)throw Error(result.error||'识别失败');setItems(result.items);setNote(result.note||'请核对时长和活动消耗。');setImage('');setShowAI(false);
 }catch(e){setErr(e instanceof Error?e.message:'识别失败，请手动输入。')}finally{setLoading(false)}}
 return <div className="inside exerciseForm"><p>记录日期：{shown(day)}</p>
 {!initial&&<><div className="two"><button className={showAI?'primary':'soft'} onClick={()=>setShowAI(true)} disabled={loading}><ImageUp size={18}/>识别截图</button><button className={!showAI?'primary':'soft'} onClick={()=>setShowAI(false)} disabled={loading}><Pencil size={18}/>手动填写</button></div>
 {showAI&&<div className="hint">{aiReady?<><p>上传 Apple 健身、Keep、手表等运动记录截图，识别运动类型、时长与活动千卡。</p><input ref={file} hidden type="file" accept="image/*" onChange={e=>{const f=e.currentTarget.files?.[0];e.currentTarget.value='';upload(f)}}/><button className="soft" disabled={loading} onClick={()=>file.current?.click()}>选择截图</button>{image&&<img className="exerciseImage" src={image} alt="待识别运动截图"/>}<button className="primary" disabled={loading||!image} onClick={analyze}>{loading?'正在识别…':'识别运动记录'}</button><small>截图会由 DeepSeek 处理，不保存原图；使用一次本组每日AI额度。请裁掉私人资料。</small></>:<p>管理员暂未配置AI密钥，可先手动填写。</p>}</div>}</>}
 {note&&<div className="hint">{note}</div>}
 {!showAI&&<><p className="small">只填实际运动消耗（活动热量），不是包含基础代谢的全天消耗。识别结果需要确认后保存。</p>
 {items.map((item,i)=><div key={i} className="exerciseEntry"><label>运动类型<input placeholder="例如力量训练、跑步" maxLength={40} value={item.name} onChange={e=>update(i,{name:e.target.value})}/></label><div className="two"><label>时长（分钟）<input type="number" inputMode="decimal" min={0} max={1440} value={item.minutes??''} placeholder="可留空" onChange={e=>update(i,{minutes:e.target.value===''?null:+e.target.value})}/></label><label>活动消耗（千卡）<input type="number" inputMode="decimal" min={0} max={5000} value={item.k??''} placeholder="请填写" onChange={e=>update(i,{k:e.target.value===''?null:+e.target.value})}/></label></div>{items.length>1&&<button className="link danger" onClick={()=>setItems(old=>old.filter((_,j)=>i!==j))}>移除此项</button>}</div>)}
 <button className="soft" disabled={items.length>=16} onClick={()=>setItems(old=>[...old,empty()])}><Plus size={18}/>再加一项运动</button>
 <button className="primary" disabled={busy||loading||items.some(i=>!i.name.trim()||i.k===null||!Number.isFinite(i.k)||i.k<0||i.k>5000||(i.minutes!==null&&(i.minutes<0||i.minutes>1440)))} onClick={()=>onSave(items.map(i=>({name:i.name.trim(),k:i.k!,minutes:i.minutes??0})))}><Check size={18}/>确认保存</button>{initial&&<button className="link danger" disabled={busy} onClick={onDelete}>删除运动记录</button>}</>}
 {err&&<div role="alert" className="error">{err}</div>}{alert}</div>
}
type BetaSpace={id:string,label:string,createdAt:number,enabled:boolean,paired:boolean,aiCalls:number};
type BetaInvite={id:string,label:string,until:number};
type BetaInfo={spaces:BetaSpace[],pending:BetaInvite[],max:number};
function BetaManager({day}:{day:string}){
 const [info,setInfo]=useState<BetaInfo>(),[label,setLabel]=useState(''),[code,setCode]=useState(''),[err,setErr]=useState(''),[busy,setBusy]=useState(false),[notice,setNotice]=useState('');
 async function load(){setInfo(await request(day,{op:'betaList'}) as unknown as BetaInfo)}
 useEffect(()=>{load().catch(e=>setErr(e.message))},[]);
 async function run(body:object){if(busy)return;setBusy(true);setErr('');setNotice('');try{const r=await request(day,body);if(r.code)setCode(r.code);await load();}catch(e){setErr(e instanceof Error?e.message:'操作失败')}finally{setBusy(false)}}
 const link=code?location.origin+'/#'+code:'';
 return <div className="inside beta"><p>仅可开通5个好友空间。每组可由1人记餐或配对2人；所有组共用管理员的 DeepSeek 密钥，每组每天独立12次。这里不显示好友餐食。</p>
 {info&&<><div className="hint">已创建 {info.spaces.length} 组 · 待使用 {info.pending.length} 个 · 总名额 {info.max}</div>
 <label>备注（仅用于你识别好友）<input value={label} onChange={e=>setLabel(e.target.value)} maxLength={24} placeholder="例如：同事A"/></label>
 <button className="primary" disabled={busy||!label.trim()||info.spaces.length+info.pending.length>=info.max} onClick={()=>run({op:'betaInvite',label:label.trim()})}><Plus size={18}/>生成好友邀请</button>
 {code&&<div className="code"><small>7天有效 · 仅用一次 · 请私发</small><strong className="inviteCode">{code}</strong><button className="primary" onClick={async()=>{try{await navigator.clipboard.writeText(link);setNotice('邀请链接已复制')}catch{setNotice('请长按下方地址复制')}}}><Copy size={18}/>复制邀请链接</button><p className="inviteCode">{link}</p>{notice&&<p>{notice}</p>}</div>}
 <h3>已开通</h3>{info.spaces.length===0&&<p className="small">还没有好友注册。</p>}
 {info.spaces.map(s=><div className="betaRow" key={s.id}><div><strong>{s.label}</strong><small>{s.enabled?'正常':'已暂停'} · {s.paired?'双人':'单人'} · 今日AI {s.aiCalls}/12</small></div><button className={'link '+(s.enabled?'danger':'')} disabled={busy} onClick={()=>{if(confirm(s.enabled?'暂停整个空间？记录保留，可恢复。':'恢复该空间访问？'))run({op:'betaToggle',id:s.id,enabled:!s.enabled})}}>{s.enabled?'暂停':'恢复'}</button></div>)}
 <h3>待使用邀请</h3>{!info.pending.length&&<p className="small">没有待使用邀请。</p>}{info.pending.map(p=><div className="betaRow" key={p.id}><div><strong>{p.label}</strong><small>截至 {new Date(p.until).toLocaleString('zh-CN',{hour12:false})}</small></div><button className="link danger" disabled={busy} onClick={()=>{if(confirm('取消这张邀请？')){setCode('');run({op:'betaCancel',id:p.id})}}}>取消</button></div>)}</>}
 {err&&<div role="alert" className="error">{err}</div>}{busy&&<p>正在同步…</p>}</div>
}
function oneHundred(n:number){return Math.round(n*100)/100}

import {createRoot} from "react-dom/client"; createRoot(document.getElementById("root")!).render(<Home/>);
