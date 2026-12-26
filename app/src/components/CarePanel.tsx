import {useState,useEffect} from 'react'
import {Link} from 'react-router'
import {HeartHandshake,Home,ClipboardCheck,TimerReset,CalendarClock,ChevronDown} from 'lucide-react'
import {useStore,today} from '@/lib/store'
import {careFor,outstanding} from '@/lib/care'
import {late,stamp} from '@/lib/leave'
import {shiftDay} from '@/pages/rollCore'
import {Button} from '@/components/ui/button'

export function TodayFollow(){
 const {data,period}=useStore()
 const [now,clock]=useState(stamp)
 useEffect(()=>{const t=setInterval(()=>clock(stamp()),20000);return()=>clearInterval(t)},[])
 const day=now.slice(0,10),q=careFor(data,day)
 const overdue=data.leaves.filter(r=>late(r,now))
 const due=data.leaves.filter(r=>r.status==='已批准'&&!r.returnedAt&&r.expectedAt?.startsWith(day)&&!late(r,now))
 const dorms=outstanding(data)
 if(period.archived||!data.students.length)return null
 return <section className="cm-today">
   <div><CalendarClock size={19}/><b>今日跟进</b></div>
   <Link className={overdue.length?'warn':''} to="/leave?tab=returns"><TimerReset size={17}/>{overdue.length?'逾期未销假':'今天待返校'} <b>{overdue.length||due.length}</b></Link>
   <Link to="/dorm?tab=ranking"><Home size={17}/>宿舍待复查 <b>{dorms.length}</b></Link>
   {q.setting.enabled&&<Link to="/talks?care=1"><HeartHandshake size={17}/>关怀提醒 <b>{q.waiting.length}</b></Link>}
   <Link to="/leave"><ClipboardCheck size={17}/>请假待审 <b>{data.leaves.filter(l=>l.status==='待审批').length}</b></Link>
 </section>
}

export default function CarePanel(){
 const {data,setData,period}=useStore()
 const [opened,toggle]=useState(()=>new URLSearchParams(location.search).get('care')==='1')
 const [viewMode,view]=useState<'weekly'|'all'|'later'>('weekly'),[query,find]=useState('')
 const later=viewMode==='later'
 const day=today(),{setting,waiting,weekly,later:paused}=careFor(data,day)
 if(period.archived)return null
 const update=(patch:Partial<typeof setting>)=>setData(prev=>({...prev,care:{...(prev.care||setting),...patch}}))
 function snooze(id:string){
   const pauses={...setting.pauses}
   if(later)delete pauses[id]
   else pauses[id]=shiftDay(day,7)
   update({pauses})
 }
 const list=(later?paused:viewMode==='weekly'?weekly:waiting).filter(({person})=>(person.name+person.studentNo).includes(query.trim()))
 return <section className="cm-pane cm-care">
   <div className="cm-head"><button className="cm-heading" aria-expanded={opened} onClick={()=>toggle(!opened)}><HeartHandshake size={19}/>学生关怀提醒
     <span className="cm-status ok">{setting.enabled?waiting.length+' 人':'已关闭'}</span><ChevronDown size={16}/></button>
     <button className="cm-link" onClick={()=>toggle(!opened)}>{opened?'收起':setting.enabled?'看看可以和谁聊聊':'调整提醒'}</button></div>
   {opened&&<>
    <p>仅教师可见。按本学期谈话记录提醒个别交流，不作评价。每周一按班级顺序轮换，建议 5 人，已谈话或暂缓的学生自动跳过。可切到全部名单查找。</p>
    <div className="cm-row"><label className="cm-check"><input type="checkbox" checked={setting.enabled} onChange={e=>update({enabled:e.target.checked})}/>开启提醒</label>
     <div><select value={setting.days} aria-label="关怀间隔" onChange={e=>update({days:Number(e.target.value)})}>{[7,14,21,30,45,60,90].map(n=><option value={n} key={n}>{n} 天未谈话</option>)}</select></div>
    </div>
    {setting.enabled&&<>
      <div className="cm-head"><div className="cm-preset"><button aria-pressed={viewMode==='weekly'} onClick={()=>view('weekly')}>本周建议 · {weekly.length}</button><button aria-pressed={viewMode==='all'} onClick={()=>view('all')}>全部可安排 · {waiting.length}</button><button aria-pressed={later} onClick={()=>view('later')}>稍后 · {paused.length}</button></div>
      <div><input type="search" placeholder="姓名或学号" aria-label="搜索关怀名单" value={query} onChange={e=>find(e.target.value)}/></div></div>
      <div className="cm-care-list">{list.map(({person,date,gap,pause})=><div key={person.id} className="cm-head">
        <div><strong>{person.name}</strong> <span>{later?'暂缓至 '+pause:date?'上次 '+date+' · 已隔 '+gap+' 天':'本学期暂无记录'}</span></div>
        <div className="cm-row"><button className="cm-link" onClick={()=>snooze(person.id)}>{later?'恢复提醒':'一周后提醒'}</button>
          <Button asChild size="sm"><Link to={'/talks?new=1&student='+encodeURIComponent(person.id)}>记一次谈话</Link></Button>
        </div>
      </div>)}{!list.length&&<p>当前没有符合条件的学生。</p>}</div>
      <p>可以从一句简单的问题开始。最近哪件事让你觉得自己有进步？</p>
    </>}
   </>}
 </section>
}
