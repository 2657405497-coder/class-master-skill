import {useState} from 'react'
import {useStore,today} from '@/lib/store'
import {accessHeaders} from '@/lib/mode'
import {from,until,spanText,type Span} from '@/lib/leave'
import {shiftDay} from '@/pages/rollCore'
import {LeaveTimes} from './LeaveTimes'
import {RefreshCw,CalendarPlus} from 'lucide-react'

export default function PhoneLeave(){
  const {data,refresh,state}=useStore()
  const [studentId,pick]=useState(''),[time,setTime]=useState<Span>({start:today(),end:today(),startSlot:'早读',endSlot:'归寝'})
  const [busy,wait]=useState(false),[hint,notify]=useState(''),[ok,success]=useState(false)
  const [query,find]=useState('')
  const roster=data.students,board=data.classInfo.leaveBoard||[]
  const name=(id:string)=>roster.find(s=>s.id===id)?.name||'学生'
  async function send(){
    if(!studentId||!time.start||!time.end||from(time)>=until(time))return notify('请选择学生并检查日期和时段。')
    wait(true);notify('');success(false)
    try{
      const res=await fetch('/api/mobile-leaves',{method:'POST',headers:{...accessHeaders(),'Content-Type':'application/json'},body:JSON.stringify({...time,studentId}),signal:AbortSignal.timeout(12000)})
      const doc=await res.json()
      if(!res.ok)throw Error(doc.error||'请联系班主任核实。')
      success(true);notify(name(studentId)+' · 报备已送达，不能代替家长申请。');pick('');find('')
    }catch(e){notify(e instanceof Error?e.message:'无法确认，请先刷新请假进度。')}
    finally{wait(false);refresh()}
  }
  return <div className="cm-phone-leave">
    <div className="cm-head"><b>请假进度 · {board.length}</b><button className="cm-link" onClick={refresh}><RefreshCw size={15}/>刷新</button></div>
    <div className="cm-phone-board">{board.map((l,i)=><div key={i} className="cm-head"><div><strong>{name(l.studentId)}</strong><small>{spanText(l)}</small></div><span className={'cm-status '+(l.status==='待审批'?'late':'ok')}>{l.status}</span></div>)}
      {board.length===0&&<p>目前没有需要显示的请假。</p>}
    </div>
    <small>仅展示今天和接下来 30 天内相关假期。驳回结果和销假仅在当天内提示。</small>
    <form className="cm-soft" onSubmit={e=>{e.preventDefault();void send()}}>
      <h2 className="cm-heading"><CalendarPlus size={19}/>代录请假</h2>
      <label>按姓名查找<input type="search" placeholder="搜索姓名，或直接从下方选择" value={query} onChange={e=>{find(e.target.value);pick('')}}/></label>
      <label>请假学生<select value={studentId} required onChange={e=>pick(e.target.value)}><option value="">选择学生</option>
        {roster.map((s,i)=>s.name.includes(query.trim())&&<option value={s.id} key={s.id}>{s.name} · 名单第 {i+1} 位</option>)}</select></label>
      <LeaveTimes value={time} onChange={setTime} min={today()} max={shiftDay(today(),30)}/>
      <p>这里只向班主任报备。外出须由监护人爸爸或妈妈本人联系班主任，经班主任转达后由值班老师开纸质假条。本页不能作为出校凭证。</p>
      <button className="cm-primary" type="submit" disabled={busy||state!=='ready'||!studentId}>{busy?'正在提交…':'提交老师审批'}</button>
      {hint&&<div role="status" className={ok?'cm-success':'cm-error'}>{hint}</div>}
    </form>
  </div>
}
