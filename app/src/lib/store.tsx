import {mergeInbox} from './inbox'
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { CLASS_TIMETABLE, seedData, type AppData, type Student } from './data'
import { accessHeaders, isCadreMode, forgetPhone, needsPair, hasInvitation, pairPhone } from './mode'
import { toast } from 'sonner'
import { localDate } from './calendar'

type State = 'loading'|'ready'|'writing'|'failed'|'conflict'|'offline'
export type Period={id:string; term:string; archived:boolean; revision:string}
interface Store {
  period:Period
  version:string
  changePeriod:(action:Record<string,unknown>)=>Promise<void>
  refresh:()=>void
  data:AppData
  demo:boolean
  setData:(update:(prev:AppData)=>AppData,delay?:number)=>void
  studentById:(id:string)=>Student|undefined
  state:State
}
const Context=createContext<Store|null>(null)
export function normalize(source:Partial<AppData>):AppData {
  if(!Array.isArray(source?.students) || source.students.some(s=>!s || typeof s.id!=='string'||typeof s.name!=='string') ||
    new Set(source.students.map(s=>s.id)).size!==source.students.length) throw Error('名册格式异常，或存在重复的学生编号')
  const blank=seedData()
  for(const [k,v] of Object.entries(blank)) {
    const value=source[k as keyof AppData]
    if(Array.isArray(v)&&value!==undefined&&(!Array.isArray(value)||value.some(x=>!x||typeof x!=='object'))) throw Error('数据结构不完整，请检查备份')
  }
  return {...blank,...source,leaves:(source.leaves||[]).map(r=>({...r,createdAt:r.createdAt||r.start})),classInfo:{...blank.classInfo,...source.classInfo}}
}
export function downloadData(data:AppData, label='班级数据备份') {
  const url=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:'application/json'}))
  const a=document.createElement('a')
  a.href=url; a.download=label+'_'+today()+'.json'; a.click()
  setTimeout(()=>URL.revokeObjectURL(url),2000)
}
async function readFile(known='') {
  const r=await fetch('/api/data',{headers:{...accessHeaders(),...(known?{'If-None-Match':known}:{})},cache:'no-store',signal:AbortSignal.timeout(10000)})
  if(r.status===304)return null
  if(r.status===401||r.status===403){if(isCadreMode())forgetPhone();throw Error('连接已失效，请让班主任重新开启分享并扫码。')}
  if(!r.ok) throw Error('未能读取本机数据。请检查工作台服务和 本机数据目录，原文件未改动。')
  const etag=r.headers.get('etag')
  if(!etag) throw Error('当前服务版本过旧，请关闭旧版窗口后重新启动。')
  const period={id:r.headers.get('X-Period')||'',revision:r.headers.get('X-Revision')||'',term:decodeURIComponent(r.headers.get('X-Term')||''),archived:r.headers.get('X-Read-Only')==='1'}
  return {etag,period,demo:r.headers.get('X-Class-Demo')==='1',data:normalize(await r.json())}
}
export function StoreProvider({children}:{children:ReactNode}){
  const [login,show]=useState(needsPair),[pin,type]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState('')
  if(!login)return <ConnectedStore>{children}</ConnectedStore>
  return <main className="cm-pair"><form onSubmit={async e=>{
    e.preventDefault();setBusy(true);setError('')
    try{await pairPhone(pin);show(false)}
    catch(err){setError(err instanceof Error?err.message:'无法连接，请确认网络。')}
    finally{setBusy(false)}
  }}><div className="cm-label">班主任工作台 · 手机协作</div><h1>班干部配对</h1>
    {hasInvitation()?<>
      <p>向老师索取 6 位配对码。一个链接仅限一台手机，请勿转发。</p>
      <label>配对码<input inputMode="numeric" type="password" value={pin} maxLength={6} placeholder="输入 6 位数字" autoComplete="off" onChange={e=>type(e.target.value.replace(/\D/g,''))}/></label>
      <button className="cm-primary" disabled={busy||pin.length!==6}>{busy?'正在配对…':'进入班级值勤'}</button>
    </>:<p>请使用班主任新发的完整链接或重新扫码。</p>}
    {error&&<p role="alert">{error}</p>}<small>仅在老师授权的设备和可信网络中使用。配对后可代录请假、登记考勤和作业。</small>
  </form></main>
}
function ConnectedStore({children}:{children:ReactNode}) {
  const [period,setPeriod]=useState<Period>({id:'',term:'',revision:'',archived:false})
  const timer=useRef<number|undefined>(undefined)
  const activeScope=useRef(''), switching=useRef(false)
  const [demo,setDemo]=useState(false)
  const [data,render]=useState<AppData|null>(null)
  const [state,display]=useState<State>('loading')
  const [hint,warn]=useState('')
  const latest=useRef<AppData|null>(null), saved=useRef<AppData|null>(null)
  const version=useRef(''), writing=useRef(false), blocked=useRef(false)
  const cadre=isCadreMode()
  useEffect(()=>{
    let mounted=true,checking=false
    async function refresh(){
      if(checking||switching.current||blocked.current||writing.current||latest.current!==saved.current) return
      const initialVersion=version.current
      checking=true
      try {
        const fresh=await readFile(initialVersion)
        if(!mounted||switching.current||blocked.current||writing.current||latest.current!==saved.current||version.current!==initialVersion)return
        if(!fresh){display('ready'); warn('');return}
        if(initialVersion&&activeScope.current!==fresh.period.revision){
          blocked.current=true;display('conflict');warn('另一窗口已调整班级或学期。请重新载入后操作。');return
        }
        activeScope.current=fresh.period.revision
        setPeriod(fresh.period)
        if(!initialVersion && !cadre) {
          const r=await fetch('/api/timetable',{signal:AbortSignal.timeout(8000)})
          if(r.ok) Object.assign(CLASS_TIMETABLE,await r.json())
        }
        if(!mounted||writing.current||blocked.current||initialVersion!==version.current||latest.current!==saved.current) return
        if(fresh.etag!==initialVersion) {
          version.current=fresh.etag
          setDemo(fresh.demo)
          latest.current=saved.current=fresh.data
          render(fresh.data)
        }
        display('ready'); warn('')
      } catch(e) {
        if(mounted&&!writing.current&&!blocked.current&&initialVersion===version.current){
          if(cadre){latest.current=saved.current=null;render(null);version.current=''}
          display('offline'); warn(e instanceof Error?e.message:'本机服务暂时没有响应')
        }
      } finally { checking=false }
    }
    void refresh()
    const tick=setInterval(()=>{if(!document.hidden) void refresh()},cadre?5000:6500)
    const leave=(event:BeforeUnloadEvent)=>{
      if(latest.current!==saved.current||writing.current){event.preventDefault();event.returnValue=true}
    }
    window.addEventListener('class-refresh',refresh)
    window.addEventListener('focus',refresh)
    window.addEventListener('beforeunload',leave)
    return ()=>{mounted=false;clearInterval(tick);window.removeEventListener('class-refresh',refresh);window.removeEventListener('focus',refresh);window.removeEventListener('beforeunload',leave)}
  },[cadre])
  // 只提交用户改动。写入期间的新编辑合并到下一次提交，每次都使用最后确认的文件版本。
  async function flush(){
    if(writing.current||blocked.current) return
    writing.current=true;display('writing');warn('')
    let attempts=0
    try{
      while(latest.current && latest.current!==saved.current) {
        const snapshot:AppData=latest.current
        const r=await fetch('/api/data',{method:'POST',headers:{...accessHeaders(),'Content-Type':'application/json','If-Match':version.current},
          body:JSON.stringify(snapshot),signal:AbortSignal.timeout(12000)})
        if(r.status===409||r.status===412){
          const fresh=await readFile()
          if(!cadre&&fresh&&activeScope.current===fresh.period.revision&&saved.current&&latest.current&&attempts<3){
            const merged=mergeInbox(saved.current,latest.current,fresh.data)
            if(merged){
              attempts++
              version.current=fresh.etag;saved.current=fresh.data;latest.current=merged;render(merged)
              continue
            }
          }
          if(!fresh||activeScope.current!==fresh.period.revision||JSON.stringify(fresh.data)!==JSON.stringify(snapshot)){
            blocked.current=true;display('conflict');warn('另一台设备已更新班级数据。本次修改尚未保存，请先保留副本，再载入新版核对。');return
          }
          version.current=fresh.etag
        } else {
          if(!r.ok) throw Error((await r.json().catch(()=>null))?.error||'写入未完成，请确认服务正在运行。')
          const tag=r.headers.get('etag')
          if(!tag) throw Error('未收到文件版本，请重试。')
          version.current=tag
        }
        saved.current=snapshot
      }
      display('ready')
    } catch(e) {
      blocked.current=true;display('failed')
      warn('尚未保存。'+(e instanceof Error ? e.message : '请重试'))
    } finally {writing.current=false}
  }
  function setData(updater:(prev:AppData)=>AppData,delay=0){
    if(period.archived){toast('旧学期已设为只读。可在班级与学期中解除。');return}
    if(!latest.current||switching.current||blocked.current){toast.error('暂时无法保存，请先核对页面提示。');return}
    const next=updater(latest.current)
    if(next===latest.current)return
    latest.current=next;render(next)
    clearTimeout(timer.current)
    if(delay){display('writing');timer.current=window.setTimeout(()=>void flush(),delay)}
    else void flush()
  }
  async function changePeriod(action:Record<string,unknown>){
    if(cadre||switching.current||state!=='ready'||blocked.current||writing.current||latest.current!==saved.current)throw Error('请等待保存完成后再切换。')
    switching.current=true
    try{
      const r=await fetch('/api/workspaces',{method:'POST',headers:{'Content-Type':'application/json','If-Match':version.current},body:JSON.stringify(action),signal:AbortSignal.timeout(30000)})
      if(!r.ok)throw Error((await r.json()).error||'班级切换未完成。')
      location.replace(action.action==='rename'||action.action==='lock'?'/settings?tab=classes':'/')
    }catch(e){switching.current=false;throw e}
  }
  if(!data) return <main className="boot"><img src="/mark.svg" alt=""/><h1>班主任工作台 · 分享版</h1><p>{hint||'正在读取班级数据…'}</p>{hint&&<button onClick={()=>location.reload()}>重新连接</button>}</main>
  return <Context.Provider value={{data,demo,setData,period,changePeriod,version:version.current,refresh:()=>window.dispatchEvent(new Event("class-refresh")),studentById:id=>data.students.find(s=>s.id===id),state}}>
    {hint&&<div role="alert" className="save-warning">{hint}
      {state==='failed'&&<button onClick={()=>{blocked.current=false;void flush()}}>重试保存</button>}
      {state!=='offline'&&!cadre&&<button onClick={()=>downloadData(data,'未保存副本')}>下载副本</button>}
      <button onClick={()=>{if(latest.current===saved.current||confirm('载入文件会放弃本页尚未保存的改动，确定继续？')){latest.current=saved.current; location.reload()}}}>重新载入</button>
    </div>}
    {children}
  </Context.Provider>
}
export function useStore(){
  const store=useContext(Context)
  if(!store) throw Error('工作台尚未加载')
  return store
}
export function uid(){
  const bytes=crypto.getRandomValues(new Uint8Array(10))
  return Array.from(bytes,v=>v.toString(16).padStart(2,'0')).join('')
}
export function today(){return localDate()}
export function useClassName(){return useStore().data.classInfo.className||'我的班级'}

