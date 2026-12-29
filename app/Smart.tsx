import {useRef,useState} from 'react'
import {Camera,Images,KeyRound,ShieldCheck,Sparkles,X,LoaderCircle} from 'lucide-react'
import type {Diary,Food} from './food'

async function post(body:object){
 const response=await fetch('/api',{method:'POST',headers:{'content-type':'application/json','x-diary':'1'},body:JSON.stringify(body),signal:AbortSignal.timeout(60000)})
 if(!response.headers.get('content-type')?.includes('json'))throw Error('暂时无法连接，请稍后重试。')
 const data=await response.json() as {error?:string,foods:Food[],slot?:number|null,note?:string}
 if(!response.ok)throw Error(data.error||"没有识别成功，请重试。")
 return data
}
export async function compress(file:File){
 if(file.size>30*1024*1024)throw Error("请选择小于 30 MB 的照片。")
 const url=URL.createObjectURL(file)
 try{
  const img=new Image()
  img.src=url
  await img.decode()
  const scale=Math.min(1,1440/Math.max(img.naturalWidth,img.naturalHeight))
  const canvas=document.createElement("canvas")
  canvas.width=Math.max(1,Math.round(img.naturalWidth*scale))
  canvas.height=Math.max(1,Math.round(img.naturalHeight*scale))
  const ctx=canvas.getContext("2d")
  if(!ctx)throw Error()
  ctx.fillStyle="white"
  ctx.fillRect(0,0,canvas.width,canvas.height)
  ctx.drawImage(img,0,0,canvas.width,canvas.height)
  const jpeg=canvas.toDataURL("image/jpeg",.81)
  if(jpeg.length>2400000)throw Error()
  return jpeg
 }catch{throw Error("这张图片无法处理，请换一张照片或截图。")}
 finally{URL.revokeObjectURL(url)}
}
export default function Smart({diary,onUpdate,onResult,manage=false}:{diary:Diary,onUpdate:()=>Promise<void>,onResult:(foods:Food[],slot?:number|null,note?:string)=>void,manage?:boolean}){
 const [setup,setSetup]=useState(manage||!diary.ai)
 const [key,setKey]=useState(''),[image,setImage]=useState(''),[text,setText]=useState('')
 const [error,setError]=useState(''),[busy,setBusy]=useState(''),[saved,setSaved]=useState(false)
 const camera=useRef<HTMLInputElement>(null),album=useRef<HTMLInputElement>(null)
 const mounted=useRef<HTMLDivElement>(null)
 async function run(label:string,action:()=>Promise<void>){
  if(busy)return
  setError('');setBusy(label)
  try{await action()}catch(e){setError(e instanceof Error&&e.name==='Error'?e.message:"网络异常或等待超时，稍后再试。")}
  finally{setBusy('')}
 }
 function pick(input:HTMLInputElement){
  const file=input.files?.[0];input.value=''
  if(file)run("处理图片中",async()=>{setImage('');setImage(await compress(file))})
 }
 const state=<>{error&&<div role="alert" className="error">{error}</div>}{busy&&<div role="status" className="row"><LoaderCircle size={18} className="spin"/>{busy}…</div>}</>
 return <div className="inside smart" ref={mounted}>
 {!diary.ready?<p>服务端密钥保护尚未就绪，请稍后再试。手动记录不受影响。</p>:setup?<><h3><KeyRound size={19}/>DeepSeek 官方 API</h3>
 {!diary.admin?<p>AI识别由管理员统一提供。若暂未连接，先使用手动记餐；每组每日独立12次。</p>:<>
 <div className="hint">{diary.ai?'已连接。更换密钥后，所有内测空间都使用新密钥。':'首次只需配置一次。所有空间的AI识别费用都从你的 DeepSeek 账户扣除。'}</div>
 <label>{diary.ai?'更换密钥':'API 密钥'}<input type="password" placeholder="sk-…" autoCapitalize="none" autoComplete="off" autoCorrect="off" spellCheck={false} maxLength={243} value={key} onChange={e=>setKey(e.target.value)}/></label>
 <small className="row"><ShieldCheck size={19}/>仅在服务器加密保存，朋友及搭子无法查看。每组每天独立12次，按北京时间重置。</small>
 {state}
 <button className="primary" disabled={!key.trim()||!!busy} onClick={()=>run("验证密钥中",async()=>{
  if(!/^sk-[A-Za-z0-9_-]{12,240}$/.test(key.trim()))throw Error('请粘贴完整的 DeepSeek 官方密钥。')
  await post({op:'key',value:key.trim()});setKey('');await onUpdate();setSaved(true);setSetup(false)
 })}>验证并保存密钥</button>
 <a href="https://platform.deepseek.com/api_keys" target="_blank" rel="noreferrer" className="link">打开 DeepSeek 密钥管理页</a>
 {diary.ai&&<div className="between"><button className="link" disabled={!!busy} onClick={()=>{setSetup(false);setError('');setKey('')}}>返回 AI 记餐</button>
 <button className="link danger" disabled={!!busy} onClick={()=>{if(confirm('移除日记中的密钥？所有空间将暂停 AI 识别，已有记录保留。'))run("移除中",async()=>{await post({op:'unset'});setKey('');setSaved(false);await onUpdate()})}}>移除密钥</button></div>}
 </>}</>:<>
 {saved&&<div className="hint">密钥验证成功，现在可以记餐了。</div>}
 <label>这餐吃了什么？
 <textarea value={text} maxLength={500} onChange={e=>setText(e.target.value)} disabled={!!busy} placeholder="午饭吃了半碗米饭、一份青椒肉丝、一个鸡蛋。也可以只拍照片。" rows={3}/></label>
 <input ref={camera} hidden type="file" capture="environment" accept="image/*" onChange={e=>pick(e.currentTarget)}/>
 <input ref={album} hidden type="file" accept="image/*" onChange={e=>pick(e.currentTarget)}/>
 {image&&<div className="photo"><img src={image} alt="待识别的餐食"/><button className="icon" aria-label="移除照片" disabled={!!busy} onClick={()=>setImage('')}><X size={18}/></button></div>}
 <div className="two"><button className="soft" disabled={!!busy} onClick={()=>camera.current?.click()}><Camera size={20}/>拍照</button>
 <button className="soft" disabled={!!busy} onClick={()=>album.current?.click()}><Images size={20}/>相册或截图</button></div>
 <small>文字和照片可任选一种。外卖截图请先裁掉姓名、电话和地址。写清米饭份量、加料或剩了多少，更方便核对。</small>
 {state}
 <button className="primary" disabled={!!busy||(!text.trim()&&!image)} onClick={()=>run('估算这一餐',async()=>{
  const r=await post({op:'analyze',text:text.trim(),image:image||undefined})
  if(mounted.current)onResult(r.foods,r.slot,r.note)
 })}><Sparkles size={18}/>识别并估算营养</button>
 <small>点击后会将这次输入的文字和压缩图片发给 DeepSeek 处理，费用由内测管理员的 API 账户承担。日记不保存原图，确认后才记入餐食。</small>
 {diary.admin&&<button disabled={!!busy} className="link" onClick={()=>{setSetup(true);setError('')}}><KeyRound size={15}/>管理 DeepSeek 密钥</button>}</>}
 </div>
}
