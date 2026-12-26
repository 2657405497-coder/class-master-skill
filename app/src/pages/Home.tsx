import {FamilyToday} from '@/components/FamilyLeave'
import {TodayFollow} from '@/components/CarePanel'
import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router'
import { Users, CalendarCheck2, NotebookPen, ClipboardList, ChevronRight, ChevronLeft, Check, Plus, CalendarDays, ArrowUpRight, BookOpenCheck, PhoneCall, BadgeCheck, PencilLine, Trash2, Armchair, CalendarClock, FileText, Megaphone, Circle, FileCheck2, ShieldAlert, ArrowRight, type LucideIcon } from 'lucide-react'
import { Dialog,DialogContent,DialogFooter,DialogHeader,DialogTitle,DialogDescription } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { toast } from 'sonner'
import { CLASS_TIMETABLE, type CourseSlot, type TodoItem } from '@/lib/data'
import { useStore, uid } from '@/lib/store'
import { localDate } from '@/lib/calendar'
import { DutySummary, WelcomeClass } from '@/components/DutySummary'
import './home.css'

const DAY='日一二三四五六'
const quick:[string,LucideIcon,string,string][]=[
  ['家长微信',FileCheck2,'/leave?family=new','jade'],['德育加减分',BadgeCheck,'/conduct','gold'],
  ['作业催交',BookOpenCheck,'/homework','sky'],['家校沟通',PhoneCall,'/parents','pink'],
  ['排座值日',Armchair,'/seats','lilac'],['生成通知',Megaphone,'/notices','orange'],
]
function Timetable({now}:{now:Date}){
  const {data,setData}=useStore()
  const d=now.getDay()
  const [offset,move]=useState(d===6?2:d===0?1:0)
  const selected=new Date(now);selected.setDate(now.getDate()+offset)
  const day=selected.getDay()
  const table=data.classInfo.timetable??CLASS_TIMETABLE
  const [draft,edit]=useState<CourseSlot[]|null>(null)
  const period=(slot:CourseSlot)=>slot.period.replaceAll('-','–')
  function save(){
    if(!draft)return
    if(draft.some(item=>!item.period.trim()||!item.course.trim()))return toast.error('请填写节次和课程名')
    setData(prev=>({...prev,classInfo:{...prev.classInfo,timetable:{...(prev.classInfo.timetable??CLASS_TIMETABLE),[day]:draft}}}))
    edit(null)
  }
  function change(i:number,key:keyof CourseSlot,value:string){
    edit(old=>old?.map((r,n)=>n===i?{...r,[key]:value}:r)??null)
  }
  return <section className="homebox timetable">
    <div className="box-title"><h2>班级课表</h2><button onClick={()=>edit([...(table[day]||[])])}><PencilLine size={14}/>编辑</button></div>
    <div className="week-choice">
      <button aria-label="上一周" onClick={()=>move(offset-7)}><ChevronLeft size={16}/></button>
      {[0,1,2,3,4,5,6].map(i=>{
        const date=new Date(selected),diff=i-((day+6)%7)
        date.setDate(selected.getDate()+diff)
        return <button className={diff===0?'picked':''} key={i} onClick={()=>move(offset+diff)} title={localDate(date)}><span>{DAY[date.getDay()]}</span><strong>{date.getDate()}</strong>{offset+diff===0&&<i/>}</button>
      })}
      <button aria-label="下一周" onClick={()=>move(offset+7)}><ChevronRight size={16}/></button>
    </div>
    <div className="daylabel">{selected.getMonth()+1}月{selected.getDate()}日 · 星期{DAY[day]}{offset===1?'（明天）':offset===0?'（今天）':''}{offset!==0&&<button onClick={()=>move(0)}>回今天</button>}</div>
    {(table[day]||[]).map((s,i)=><div className="course" key={i}><span>{period(s)}</span><strong>{s.course}</strong><small>{s.teacher}</small></div>)}
    {!table[day]?.length&&<div className="no-course"><CalendarDays size={23}/>当天没有排课<button onClick={()=>move(offset+(day===6?2:1))}>查看下一天</button></div>}
    <Dialog open={!!draft} onOpenChange={o=>{if(!o)edit(null)}}><DialogContent>
      <DialogHeader><DialogTitle>编辑星期{DAY[day]}的课表</DialogTitle><DialogDescription>保存后每周重复使用，教室里的课表也会更新。</DialogDescription></DialogHeader>
      {draft?.map((s,i)=><div key={i} className="grid grid-cols-[1fr_1.5fr_1fr_28px] gap-1.5 items-center">
        {(['period','course','teacher'] as const).map((k,n)=><Input key={k} aria-label={['节次','课程','教师'][n]} placeholder={['节次','课程','教师'][n]} value={s[k]} onChange={e=>change(i,k,e.target.value)}/>)}
        <button aria-label="删除课程" onClick={()=>edit(draft.filter((_,n)=>n!==i))}><Trash2 size={16}/></button></div>)}
      <Button variant="outline" onClick={()=>edit([...(draft||[]),{period:'',course:'',teacher:''}])}><Plus/>添加课程</Button>
      <DialogFooter><Button variant="ghost" onClick={()=>edit(null)}>取消</Button><Button onClick={save}>保存课表</Button></DialogFooter>
    </DialogContent></Dialog>
  </section>
}
type Reminder={key:string;title:string;note:string;icon:LucideIcon;to:string;date:string;color:string;todo?:TodoItem}
export default function Home(){
  const {data,setData}=useStore(),location=useLocation()
  const [now,clock]=useState(()=>new Date()),[open,show]=useState(false),[all,toggle]=useState(false)
  const date=localDate(now),hour=now.getHours()
  const [title,write]=useState(''),[due,pick]=useState(date),[priority,choose]=useState<TodoItem['priority']>('中')
  useEffect(()=>{const t=setInterval(()=>clock(new Date()),30000);return()=>clearInterval(t)},[])
  useEffect(()=>{if(location.search.includes('focus=agenda'))document.getElementById('agenda')?.scrollIntoView({block:'center',behavior:'smooth'})},[location])
  const active=new Set(data.students.filter(s=>s.status==='在读').map(s=>s.id))
  const marked=new Set(data.attendance.filter(a=>a.date===date&&active.has(a.studentId)).map(a=>a.studentId)).size
  const leaves=data.leaves.filter(r=>r.status==='待审批')
  const hw=data.homework.filter(h=>!h.done)
  const pending=data.todos.filter(t=>!t.done)
  const urgency={高:0,中:1,低:2}
  const items:Reminder[]=[
    ...pending.map(todo=>({key:todo.id,title:todo.title,note:todo.priority==='高'?'高优先级':'工作待办',icon:Circle,to:'/todo',date:todo.date,color:todo.priority==='高'?'orange':'jade',todo})),
    ...data.safetyChecks.filter(s=>!s.rectified&&s.result==='需整改').map(s=>({key:s.id,title:s.area+' · '+s.issue,note:'安全整改',icon:ShieldAlert,to:'/safety',date:s.deadline||date,color:'orange'})),
    ...leaves.map(r=>({key:r.id,title:(data.students.find(s=>s.id===r.studentId)?.name||'学生')+'的请假申请',note:r.handoff?r.handoff.relayedAt?'等开条确认':'待转达值班老师':'待核实',icon:FileCheck2,to:r.handoff?'/leave?tab=family':'/leave',date:(r.createdAt||r.start).slice(0,10),color:'gold'})),
    ...data.leaves.filter(r=>r.handoff&&r.status==='已批准'&&!r.returnedAt&&r.expectedAt).map(r=>({key:'return-'+r.id,title:'核实'+(data.students.find(s=>s.id===r.studentId)?.name||'学生')+'返校',note:r.expectedAt!.slice(11)+' 前返校',icon:FileCheck2,to:'/leave?tab=returns',date:r.expectedAt!.slice(0,10),color:'orange'})),
    ...data.keyDates.filter(k=>k.date>=date).map(k=>({key:k.id,title:k.title,note:k.category+'提醒',icon:CalendarClock,to:'/keydates',date:k.date,color:'lilac'})),
    ...hw.map(h=>({key:h.id,title:h.title,note:h.missingIds.length?h.missingIds.length+' 人未交':'作业收发',icon:BookOpenCheck,to:'/homework',date:h.deadline||date,color:'sky'})),
  ]
  if(active.size>marked && (data.classInfo.timetable??CLASS_TIMETABLE)[now.getDay()]?.length)
    items.push({key:'attendance',title:'完成今日考勤',note:(active.size-marked)+' 人待登记',icon:CalendarCheck2,to:'/classroom?tab=attendance',date,color:'jade'})
  items.sort((a,b)=>a.date.localeCompare(b.date)||urgency[a.todo?.priority||'中']-urgency[b.todo?.priority||'中'])
  const display=(all?items:items.filter(i=>i.date<=date)).slice(0,6)
  const stats:[string,number,string,LucideIcon,string,string][]=[
    ['在读学生',active.size,'人',Users,'jade','/students'],['今日已点名',marked,'/ '+active.size,CalendarCheck2,'orange','/attendance'],
    ['未完成待办',pending.length,'项',ClipboardList,'gold','/todo'],['进行中作业',hw.length,'项',NotebookPen,'sky','/homework']
  ]
  const greet=hour<6?'夜深了':hour<11?'早上好':hour<14?'中午好':hour<18?'下午好':'晚上好'
  function add(){
    if(!title.trim()||!due)return toast.error('请填写事项和日期')
    const todo={id:uid(),title:title.trim(),priority,date:due,done:false}
    setData(d=>({...d,todos:[todo,...d.todos]}))
    show(false);write('');choose('中');toggle(due>date);toast.success('已加入工作日志')
  }
  function complete(id:string,done=true){
    setData(d=>({...d,todos:d.todos.map(t=>t.id===id?{...t,done}:t)}))
    if(done)toast('已完成待办',{action:{label:'撤销',onClick:()=>complete(id,false)}})
  }
  return <div className="today">
    <section className="hello">
      <div className="dateline"><CalendarDays size={15}/>{now.getFullYear()}年{now.getMonth()+1}月{now.getDate()}日<span/>星期{DAY[now.getDay()]}</div>
      <h1>{greet}，{data.classInfo.teacher?(data.classInfo.teacher.endsWith('老师')?data.classInfo.teacher:data.classInfo.teacher[0]+'老师'):'老师'}</h1>
      <p>{data.classInfo.className} · {items.some(i=>i.date<=date)?'今天有 '+items.filter(i=>i.date<=date).length+' 件事待处理':'今天暂无待办事项'}</p>
      <div className="hero-actions">{data.students.length?<Link to="/classroom?tab=attendance"><CalendarCheck2 size={17}/>开始点名</Link>:<Link to="/students?import=registry"><Users size={17}/>导入学籍</Link>}<button onClick={()=>{pick(date);show(true)}}><Plus size={17}/>新建待办</button></div>
    </section>
    {!data.students.length&&<WelcomeClass/>}
    <FamilyToday/>
    <TodayFollow/>
    <section className="snapshot">{stats.map(([label,value,unit,Icon,color,to])=><Link key={label} to={to}><span className={'tint '+color}><Icon/></span><div><p>{label}</p><b>{value}</b><small>{unit}</small></div><ChevronRight size={16}/></Link>)}</section>
    <div className="home-lower">
      <div className="stack">
        <section className="homebox shortcuts"><div className="box-title"><h2>常用工具</h2><Link to="/docs">文书模板 <ArrowUpRight size={15}/></Link></div>
          <div className="shortcut-row">{quick.map(([name,Icon,to,color])=><Link key={name} to={to}><span className={'tint '+color}><Icon/></span>{name}</Link>)}</div>
        </section>
        {data.students.length>0&&<DutySummary date={date}/>}
        <section className="homebox agenda" id="agenda">
          <div className="box-title"><h2>待办与提醒</h2><div className="mini-tabs"><button aria-pressed={!all} onClick={()=>toggle(false)}>今天</button><button aria-pressed={all} onClick={()=>toggle(true)}>全部</button></div><Link to="/todo">工作日志 <ChevronRight size={15}/></Link></div>
          {display.map(({key,title:label,note,icon:Icon,to,date:when,color,todo})=><div className="reminder" key={key}>
            {todo?<button aria-label={'完成 '+label} onClick={()=>complete(key)}><Circle size={19}/><Check size={15}/></button>:<span className={'tint '+color}><Icon/></span>}
            <Link to={to}><b>{label}</b><small>{note}</small><time className={when<date?'late':''}>{when<date?'已逾期 · ':''}{when===date?'今天':when.slice(5)}</time><ChevronRight size={15}/></Link>
          </div>)}
          {!display.length&&<div className="quiet">
            <span><Check size={23} strokeWidth={2.4}/></span><div><strong>{!all&&items.length?'今天的事项已处理':'暂无待处理事项'}</strong><p>{!all&&items.length?'近期还有 '+items.length+' 件事，切到“全部”即可查看。':'请假、作业和日程提醒会在这里汇总。'}</p></div><button onClick={()=>{pick(date);show(true)}}><Plus size={15}/>添加</button></div>}
          {display.length===6&&<Link to="/todo" className="agenda-link">查看工作日志<ArrowRight size={15}/></Link>}
        </section>
      </div>
      <div className="stack"><Timetable now={now}/><Link className="reportlink" to="/reports"><FileText size={19}/>生成班级报告<span>日报 · 周报 · 月报</span><ChevronRight size={15}/></Link></div>
    </div>
    <Dialog open={open} onOpenChange={show}><DialogContent><DialogHeader><DialogTitle>新建待办</DialogTitle><DialogDescription>同步到工作日志，到期当天在首页提醒。</DialogDescription></DialogHeader>
      <form className="space-y-5" onSubmit={e=>{e.preventDefault();add()}}>
        <label className="block text-sm">待办事项<Input className="mt-2" required autoFocus value={title} onChange={e=>write(e.target.value)} maxLength={180} placeholder="例如，收齐本周实训记录"/></label>
        <div className="grid grid-cols-2 gap-4 text-sm"><label>到期日期<Input type="date" className="mt-2" required value={due} onChange={e=>pick(e.target.value)}/></label>
        <label>优先级<select aria-label="优先级" className="mt-2 block border rounded-lg w-full h-9 bg-white px-2" value={priority} onChange={e=>choose(e.target.value as TodoItem['priority'])}><option>高</option><option>中</option><option>低</option></select></label></div>
        <DialogFooter><Button type="button" variant="outline" onClick={()=>show(false)}>取消</Button><Button type="submit">添加待办</Button></DialogFooter>
      </form>
    </DialogContent></Dialog>
  </div>
}
