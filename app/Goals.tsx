import {useState} from 'react'
import {Calculator,Check,ShieldCheck,Settings2} from 'lucide-react'
import {type Profile} from './food'
import {suggest,type Body} from './targets'

const fields=[['k','热量','千卡'],['p','蛋白质','克'],['c','碳水','克'],['f','脂肪','克']] as const
const activities=['久坐为主，很少运动','轻度活动，经常步行','中等活动，经常锻炼或体力工作','高活动量，重体力或高强度训练']
export default function Goals({initial,save,busy,alert}:{initial:Profile,save:(p:Profile)=>void,busy:boolean,alert:React.ReactNode}){
 const [profile,setProfile]=useState(initial)
 const [body,setBody]=useState<Body>({age:0,height:0,weight:0,sex:'',activity:-1,goal:0})
 const [auto,setAuto]=useState(!initial.k&&!initial.p)
 const [applied,setApplied]=useState(false)
 const rec=suggest(body)
 return <div className="inside goals">
 <label>昵称<input required maxLength={12} value={profile.name} onChange={e=>setProfile({...profile,name:e.target.value})}/></label>
 <nav><button className={auto?'on':''} onClick={()=>setAuto(true)}><Calculator size={17}/>估算目标</button>
 <button className={!auto?'on':''} onClick={()=>setAuto(false)}><Settings2 size={17}/>手动设置</button></nav>
 {auto?<>
 <small className="row"><ShieldCheck size={17}/>身体数据仅用于本次计算，不上传、不保存。</small>
 <div className="two">
 <div><label>公式使用的性别</label><nav>{['男','女'].map((v,i)=><button key={v} className={body.sex===['m','f'][i]?'on':''} onClick={()=>setBody({...body,sex:['m','f'][i]})}>{v}</button>)}</nav></div>
 {([['age','年龄（岁）','19–64'],['height','身高（厘米）','如 170'],['weight','体重（公斤）','如 65']] as const).map(([k,title,hint])=><label key={k}>{title}
 <input type="number" inputMode={k==='age'?'numeric':'decimal'} placeholder={hint} value={body[k]||''} onChange={e=>setBody({...body,[k]:+e.target.value})}/></label>)}
 </div>
 <label>日常活动量<select value={body.activity} onChange={e=>setBody({...body,activity:+e.target.value})}>
 <option value="-1" disabled>选择最接近平常的一项</option>{activities.map((v,i)=><option key={v} value={i}>{v}</option>)}</select></label>
 <div><label>当前目标</label><nav>{['维持体重','温和减脂','力量训练'].map((v,i)=><button key={v} className={body.goal===i?'on':''} onClick={()=>setBody({...body,goal:i})}>{v}</button>)}</nav></div>
 {rec.values?<div className="recommend">
 <small>估计维持体重需要 {rec.maintenance} 千卡／天</small>
 <div className="two">{fields.map(([k,n,u])=><div key={k}><small>{n}</small><strong>{rec.values[k]} {u}</strong></div>)}</div>
 <p className="small">{rec.why}</p>
 <button className="primary" onClick={()=>{setProfile({...profile,...rec.values});setApplied(true);setAuto(false)}}>采用建议并核对</button></div>:<div role="status" className="hint">{rec.error}</div>}
 <small>仅供 19–64 岁一般健康成人参考。孕期、哺乳期、饮食障碍或有疾病相关饮食需求时，请按专业建议手动设置。</small>
 <details><summary>估算方法与来源</summary><p className="small">用加拿大卫生部公布的<a target="_blank" rel="noreferrer" href="https://www.canada.ca/en/health-canada/services/food-nutrition/healthy-eating/dietary-reference-intakes/tables/equations-estimate-energy-requirement.html">成人能量需要量公式</a>估计维持热量，按<a target="_blank" rel="noreferrer" href="https://www.canada.ca/en/health-canada/services/food-nutrition/healthy-eating/dietary-reference-intakes/tables/reference-values-macronutrients.html">宏量营养素参考范围</a>分配。减脂调整和比例是本工具的起始值，可按实际体重趋势调整。</p></details>
 </>:<form className="goalsForm" onSubmit={e=>{e.preventDefault();save(profile)}}>
 {applied&&<div className="hint">已填入建议值。可以微调，点击保存后才会生效。</div>}
 <div className="two">{fields.map(([k,title,unit])=><label key={k}>{title}（{unit}）
 <input type="number" inputMode="decimal" min={0} max={9999} step="0.1" value={profile[k]||''} placeholder="不设目标" onChange={e=>setProfile({...profile,[k]:+e.target.value})}/></label>)}</div>
 <small>每天的目标可留空。昵称和已保存目标对搭子可见。</small>
 {alert}<button className="primary" disabled={busy||!profile.name.trim()}><Check size={18}/>保存设置</button></form>}
 {auto&&<button className="link" disabled={busy||!profile.name.trim()} onClick={()=>save({...initial,name:profile.name})}>仅保存昵称</button>}
 {auto&&alert}</div>
}
