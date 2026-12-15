import { useState } from 'react'
import { toast } from 'sonner'
import { BedDouble, Copy, Shuffle, Undo2, UserRoundCheck } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useStore, today } from '@/lib/store'
import { monday, shiftDay, unavailable, weekDates } from '@/lib/duty'
import type { AppData } from '@/lib/data'

type Rows=NonNullable<AppData['dormDuties']>
const week=['周一','周二','周三','周四','周五','周六','周日']
const tasks='扫地拖地、垃圾清运、桌面整理'
const selectStyle='min-w-0 max-w-full h-9 rounded-lg border border-stone-200 px-2 text-sm bg-white'

export default function DormRoster(){
  const {data,setData,state}=useStore()
  const [selected,pick]=useState('')
  const [anchor,choose]=useState(today)
  const [undo,remember]=useState<{before:Rows;after:Rows;dorm:string;start:string}|null>(null)
  const dorms=[...new Set(data.students.map(s=>s.dorm).filter(d=>d&&d!=='待分配'&&d!=='走读'))].sort((a,b)=>a.localeCompare(b,'zh',{numeric:true}))
  const dorm=dorms.includes(selected)?selected:dorms[0]
  const members=data.students.filter(s=>s.dorm===dorm&&s.status==='在读')
  const start=monday(anchor)
  const all=data.dormDuties??[]
  const days=weekDates(start).slice(0,5)
  const dates=days.map((date,i)=>{
    const blocked=unavailable(data,date)
    const eligible=members.filter(s=>!blocked.has(s.id))
    const row=all.find(r=>r.dorm===dorm&&r.date===date)
    const id=row?.studentId||''
    const old=data.students.find(s=>s.id===id)
    const name=eligible.find(s=>s.id===id)?.name
    return {date,day:week[i],role:row?.role??tasks,blocked,eligible,id,name,old,saved:!!row}
  })
  const pending=dates.filter(d=>!d.name)
  const ready=state==='ready'||state==='writing'
  if(!dorm)return <p className="p-4">请先在学生档案中分配宿舍。</p>
  function update(next:Rows){
    if(!ready)return
    let done=false
    setData(prev=>{
      if(prev!==data)return prev
      done=true
      return {...prev,dormDuties:next}
    })
    if(done)remember({before:all,after:next,dorm,start})
    else toast.error('资料已更新，请重新核对')
  }
  function assign(i:number,id:string,role=dates[i].role){
    const {date}=dates[i]
    update([...all.filter(r=>r.dorm!==dorm||r.date!==date),{dorm,date,studentId:id,role}])
  }
  function fill(reset:boolean){
    if(reset&&dates.some(d=>d.saved)&&!confirm('要重新分配这个宿舍本周的值日生吗？自定义任务将保留。'))return
    const next=all.filter(r=>r.dorm!==dorm||!days.includes(r.date))
    const counts=new Map(members.map(m=>[m.id,0]))
    const count=(id:string)=>counts.set(id,(counts.get(id)??0)+1)
    for(const r of next)if(r.dorm===dorm&&r.date<start&&r.date>=shiftDay(start,-28))count(r.studentId)
    if(!reset)for(const d of dates)if(d.name)count(d.id)
    let changed=0
    for(const d of dates){
      const candidates=[...d.eligible].sort((a,b)=>counts.get(a.id)!-counts.get(b.id)!)
      const id=(!reset&&d.name)?d.id:candidates[0]?.id||''
      if(reset||!d.name)count(id)
      if(id!==d.id)changed++
      next.push({dorm,date:d.date,studentId:id,role:d.role})
    }
    if(!reset&&!changed)return toast('没有可用的替班同学，请核对宿舍成员和考勤。')
    update(next)
  }
  async function copy(){
    const lines=dates.map(d=>d.day+' '+d.date.slice(5)+'　'+(d.name||'待安排')+' · '+d.role)
    try{
      await navigator.clipboard.writeText([dorm+' · 宿舍卫生值日表',...lines,'周末大扫除由在宿同学共同完成。'].join('\n'))
      toast.success('已复制本周宿舍值日表')
    }catch{toast.error('复制失败，请检查浏览器的剪贴板权限。')}
  }
  const canUndo=undo&&all===undo.after&&dorm===undo.dorm&&start===undo.start
  return <section className="rounded-2xl bg-white border border-stone-200 p-4 sm:p-6 space-y-4">
    <div className="flex gap-3 flex-wrap items-center">
      <h2 className="font-semibold flex items-center gap-2"><BedDouble size={19}/>宿舍卫生值日</h2>
      <select className={selectStyle} aria-label="值日宿舍" value={dorm} onChange={e=>pick(e.target.value)}>
        {dorms.map(d=><option key={d}>{d}</option>)}
      </select>
      <label className="text-sm">选择周内日期 <input className={selectStyle} aria-label="宿舍值日日期" type="date" value={anchor}
        onChange={e=>{const v=e.target.value;if(v&&monday(v)&&shiftDay(monday(v),6))choose(v)}}/></label>
    </div>
    <p className="text-sm text-slate-500">本宿舍 {members.length} 人 · 周一到周五每天一人。可直接换人或改任务，自动排班会避开请假和不在校的同学。</p>
    <div className="flex gap-2 flex-wrap">
      <Button size="sm" disabled={!ready||!members.length} onClick={()=>fill(true)}><Shuffle/>生成值日表</Button>
      <Button size="sm" variant="outline" disabled={!ready||!pending.length||!members.length} onClick={()=>fill(false)}><UserRoundCheck/>补齐空缺</Button>
      <Button size="sm" variant="outline" disabled={!canUndo||!ready} onClick={()=>{if(canUndo)setData(p=>p.dormDuties===undo.after?{...p,dormDuties:undo.before}:p);remember(null)}}><Undo2/>撤销</Button>
      <Button size="sm" variant="outline" onClick={copy}><Copy/>复制本周</Button>
    </div>
    <div className="divide-y">{dates.map((d,i)=><div key={dorm+d.date} className="grid gap-2 items-center grid-cols-[6rem_minmax(0,1fr)] md:grid-cols-[8rem_minmax(0,1fr)_minmax(0,1.4fr)] py-3">
      <label htmlFor={'dorm-duty-'+i} className="text-sm font-medium">{d.day} {d.date.slice(5)}
        {!d.name&&<small className="block text-amber-700">{d.id?d.blocked.get(d.id)||'已调宿':'待安排'}</small>}
      </label>
      <select id={'dorm-duty-'+i} aria-label={d.day+'宿舍值日生'} className={selectStyle} disabled={!ready} value={d.id} onChange={e=>assign(i,e.target.value)}>
        <option value="">留空 · 待安排</option>
        {d.id&&!members.some(m=>m.id===d.id)&&<option disabled value={d.id}>{d.old?.name||'已离班'}</option>}
        {members.map(s=><option key={s.id} value={s.id} disabled={d.blocked.has(s.id)}>{s.name} · {s.studentNo} {d.blocked.get(s.id)}</option>)}
      </select>
      <input key={d.role} aria-label={d.day+'宿舍任务'} className={selectStyle+' col-span-2 md:col-span-1'} disabled={!ready} maxLength={80} defaultValue={d.role}
        onKeyDown={e=>{if(e.key==='Enter'&&!e.nativeEvent.isComposing)e.currentTarget.blur()}}
        onBlur={e=>{const value=e.target.value.trim()||d.role;e.target.value=value;if(value!==d.role)assign(i,d.id,value)}}/>
    </div>)}</div>
  </section>
}
