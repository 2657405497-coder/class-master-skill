import {useEffect, useState} from 'react'
import {useStore} from '@/lib/store'
import {term} from '@/lib/calendar'
import {Check, CalendarPlus, LockKeyhole, School, Pencil, X, Plus} from 'lucide-react'
import {toast} from 'sonner'
import {Button} from '@/components/ui/button'
type Entry={id:string;group:string;name:string;term:string;archived:boolean;count?:number}
type Job='class'|'term'|'rename'
const tips={class:'从空名册开始，导入另一班的学生。班级记录、文书和历史版本相互独立。',term:'可分别选择要沿用的资料。旧考勤、成绩、草稿、临时替班和其他记录全部留在原学期。',rename:'修改当前学期的显示名称。不会根据日期替你移动旧记录。'}
export default function Periods(){
  const {period,changePeriod,state,data}=useStore()
  const [items,list]=useState<Entry[]>([]),[mode,change]=useState<Job|null>(null),[busy,setBusy]=useState(false)
  const [name,enter]=useState(''),[label,write]=useState(''),[lock,toggle]=useState(true)
  const [retain,carry]=useState({roster:true,seats:true,duty:true,timetable:true})
  useEffect(()=>{
    let ok=true
    fetch('/api/workspaces').then(async r=>{if(!r.ok)throw Error();const out=await r.json();if(ok)list(out.items)})
      .catch(()=>toast.error('没有读到班级列表，请检查工作台服务。'))
    return ()=>{ok=false}
  },[period.revision])
  const editable=state==='ready'&&!busy
  async function run(body:Record<string,unknown>){
    if(!editable)return
    setBusy(true)
    try{await changePeriod(body)}
    catch(err){toast.error(err instanceof Error?err.message:'操作未完成');setBusy(false)}
  }
  function edit(job:Job){
    carry({roster:true,seats:true,duty:true,timetable:true})
    change(job);enter('');write(job==='rename'?period.term:job==='class'?term():'');toggle(true)
  }
  return <section className="cm-pane" id="classes">
    <div className="cm-head"><div><h2><School size={20}/>班级与学期</h2><p>切换后会停用手机分享，其他已打开的窗口请重新载入。</p></div>
    <div className="cm-row"><Button variant="outline" onClick={()=>edit('class')}><Plus/>新建班级</Button><Button onClick={()=>edit('term')}><CalendarPlus/>开新学期</Button></div></div>
    <div className="cm-periods">{items.map(item=>{
      const active=item.id===period.id
      return <button key={item.id} disabled={active||!editable} aria-current={active} onClick={()=>run({action:'switch',id:item.id})}>
        <span>{active?data.classInfo.className:item.name} <small>{active?data.students.length:item.count??'—'} 人</small></span>
        <span>{item.term}</span><em>{item.archived&&<LockKeyhole size={13}/>}{item.archived?'只读 · ':''}{active?<><Check size={14}/> 当前</>:'切换'}</em>
      </button>
    })}</div>
    <div className="cm-row"><button className="cm-link" onClick={()=>edit('rename')}><Pencil size={14}/>修改学期名</button>
      <button className="cm-link" disabled={!editable} onClick={()=>run({action:'lock',archived:!period.archived})}><LockKeyhole size={14}/>{period.archived?'解除只读':'设为只读'}</button></div>
    {mode&&<form className="cm-soft" onSubmit={e=>{e.preventDefault();void run({action:mode,name,term:label,archivePrevious:lock,retain})}}>
      <div className="cm-head"><strong>{{class:'新建班级',term:'为'+data.classInfo.className+'开新学期',rename:'修改学期名'}[mode]}</strong><button type="button" aria-label="取消操作" onClick={()=>change(null)}><X size={17}/></button></div>
      <p>{tips[mode]}</p>
      <div className="cm-cols">{mode==='class'&&<label>新班级名称<input value={name} onChange={e=>enter(e.target.value)} placeholder="填写班级名称" maxLength={60} required/></label>}
        <label>学期名称<input value={label} onChange={e=>write(e.target.value)} placeholder="例如 2026—2027 学年第二学期" maxLength={60} required/></label>
      </div>
      {mode==='term'&&<div className="cm-row">
        {([['roster','名册'],['seats','座位'],['duty','基础值日组'],['timetable','课表']] as const).map(([key,label])=>{
          const disabled=!retain.roster&&(key==='seats'||key==='duty')
          return <label key={key} className="cm-check"><input type="checkbox" disabled={disabled} checked={!disabled&&retain[key]} onChange={e=>carry({...retain,[key]:e.target.checked})}/>沿用{label}</label>
        })}
      </div>}
      {mode==='term'&&<label className="cm-check"><input type="checkbox" checked={lock} onChange={e=>toggle(e.target.checked)}/> 将原学期设为只读，仍能随时切回查看</label>}
      <Button disabled={!editable||!label.trim()||mode==='class'&&!name.trim()} type="submit">{mode==='rename'?'保存学期名':'确认创建并切换'}</Button>
    </form>}
  </section>
}
