import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { AlertCircle, CalendarDays, CheckCircle2, ChevronLeft, ChevronRight, Copy, Plus, RotateCcw, Trash2, Undo2, UserRoundCheck } from 'lucide-react'
import { toast } from 'sonner'
import { useStore, today, uid } from '@/lib/store'
import { DUTY_ROLES, type DutyGroup, type DutyMember } from '@/lib/data'
import { assign, conflicts, dutyNotice, editDuties, fillDuties, issues, makeDuties, monday, revertDay, shiftDay, weekDates } from '@/lib/duty'
import './duty.css'

const days = '日一二三四五六'
const weekday = (d:string) => days[new Date(d+'T00:00:00Z').getUTCDay()]
const short = (d:string) => d.slice(5).replace('-','/')
const range = (g:DutyGroup) => g.start ? short(g.start)+' – '+short(shiftDay(g.start,6)) : '日期待定'
const same = (a:DutyMember[], b:DutyMember[]) =>
  a.length===b.length && a.every((r,i)=>r.role===b[i].role && r.studentId===b[i].studentId)
const locate = (groups:DutyGroup[], d:string) => groups.findIndex(g=>g.start && g.start<=d && d<=shiftDay(g.start,6))

type Selection = {week:number; date:string; daily:boolean}
type Change = {before:DutyGroup[]; after:DutyGroup[]; selection:Selection; action:string}

export default function DutyEditor(){
  const [params]=useSearchParams()
  const query=params.get('date')||''
  const initial=shiftDay(query,0)||today()
  return <Schedule initial={initial} key={initial}/>
}

function Schedule({initial}:{initial:string}) {
  const {data,setData,state}=useStore()
  const groups=data.dutyGroups
  const [selection,select]=useState<Selection>(()=>({
    week:Math.max(0,locate(groups,initial)), date:initial, daily:true,
  }))
  const [anchor,setAnchor]=useState(initial)
  const [weeks,setWeeks]=useState(4)
  const [showPlan,show]=useState(false)
  const [history,setHistory]=useState<Change[]>([])
  const [last,report]=useState('')
  const index=Math.min(selection.week,Math.max(0,groups.length-1))
  const group: DutyGroup | undefined=groups[index]
  const legacy=groups.length>0 && groups.every(g=>!g.start)
  const dates=group?.start?weekDates(group.start):[]
  const date=dates.includes(selection.date)?selection.date:dates.includes(today())?today():dates[0]||''
  const daily=!!date && selection.daily
  const adjusted=!!group?.overrides?.[date]
  const baseDays=dates.filter(d=>!group?.overrides?.[d])
  const affected=daily?[date]:baseDays
  const rows=(daily?group?.overrides?.[date]:undefined)??group?.members??[]
  const students=new Map(data.students.map(s=>[s.id,s]))
  const active=new Set(data.students.filter(s=>s.status==='在读').map(s=>s.id))
  const blocked=conflicts(data,affected)
  const available=new Set([...active].filter(id=>!blocked.has(id)))
  const warnings=issues(rows,active,blocked)
  const missing=warnings.filter(Boolean).length
  const undo=history.at(-1)
  const canEdit=state==='ready'||state==='writing'
  const validAnchor=anchor && monday(anchor) && shiftDay(monday(anchor),7*Math.max(groups.length,weeks)-1)
  const actualStart=monday(anchor)

  function commit(next:DutyGroup[],action:string,focus=selection) {
    if(!canEdit)return
    let accepted=false
    setData(prev=>{
      if(prev!==data)return prev
      accepted=true
      return {...prev,dutyGroups:next}
    })
    if(!accepted)return toast.error('班级资料已更新，请核对后重试。')
    setHistory(h=>[...(h.at(-1)?.after===groups?h.slice(-9):[]),{before:groups,after:next,selection,action}])
    select(focus)
    report(action)
  }
  function undoLast(){
    if(!undo||undo.after!==groups)return
    setData(prev=>prev.dutyGroups===undo.after?{...prev,dutyGroups:undo.before}:prev)
    setHistory(h=>h.slice(0,-1))
    select(undo.selection)
    report('已撤销上次操作')
  }
  function setGroup(g:DutyGroup,action:string){
    commit(groups.map(item=>item.id===g.id?g:item),action)
  }
  function change(next:DutyMember[],action:string){
    if(!group||same(rows,next))return
    setGroup(editDuties(group,daily?date:null,next),action)
  }
  function generate(){
    if(!validAnchor||!active.size)return
    if(groups.length && !confirm('将重新生成 '+weeks+' 周的值日表，替换全部原轮值和单日调整。确认重新生成？'))return
    const next=makeDuties(data,actualStart,weeks,DUTY_ROLES,uid)
    commit(next,'已生成 '+weeks+' 周值日安排',{week:0,date:anchor,daily:true})
    show(false)
  }
  function bindDates(){
    if(!validAnchor || !legacy)return
    const next=groups.map((g,i)=>({...g,start:shiftDay(actualStart,7*i)}))
    commit(next,'已保留原名单并设置日期',{week:index,date:shiftDay(anchor,index*7),daily:true})
  }
  function jump(week:number, day?:string){
    const d=day||(groups[week].start ? weekDates(groups[week].start)[Math.max(0,dates.indexOf(date))] : '')
    select({week,date:d||'',daily:day?true:selection.daily})
    report('')
  }
  function fill(){
    const next=fillDuties(rows,active,blocked,groups)
    const count=rows.filter((m,i)=>m.studentId!==next[i].studentId).length
    if(!count)return toast('暂时没有可补位的同学，请核对出勤或手动调整岗位。')
    change(next,'已补位 '+count+' 人'+(missing>count?'，还有 '+(missing-count)+' 个岗位待安排':''))
  }
  async function copy(all:boolean) {
    if(!group)return
    const text=all?'卫生值日安排\n'+groups.map(g=>dutyNotice(data,g)).join('\n\n'):dutyNotice(data,group,daily?date:undefined)
    try { await navigator.clipboard.writeText(text); toast.success('已复制值日安排。未到岗人员显示为待安排。') }
    catch { toast.error('请允许浏览器使用剪贴板。') }
  }

  const startField=<label>第一周任选一天<input type="date" min="0001-01-01" max="9999-12-31" value={anchor} aria-label="第一周日期" onChange={e=>setAnchor(e.target.value)}/></label>
  return <div className="duty">
    <header className="du-toolbar">
      <div><h2>卫生值日表</h2><p>{groups.length?'共 '+groups.length+' 周 · 可按天替班，也可调整整周':'先生成轮值，再按需调整同学和岗位'}</p></div>
      {group&&<div className="du-tools">
        <button onClick={()=>void copy(true)}><Copy/>复制全表</button>
        <button onClick={()=>show(!showPlan)} aria-expanded={showPlan}><CalendarDays/>{showPlan?'收起':'重新排班'}</button>
      </div>}
    </header>
    {!active.size&&<div className="du-message warn">暂无在读学生。<Link to="/students">前往学生档案导入名单 →</Link></div>}
    {legacy&&!showPlan&&<section className="du-box du-plan">
      <h3>为原值日表设置日期</h3>
      <p>原来的 {groups.length} 周名单已保留。确认第一周日期后，可查请假和安排单日替班。</p>
      <div className="du-tools">{startField}
        <button className="du-primary" disabled={!validAnchor||!canEdit} onClick={bindDates}>绑定日期，保留名单</button>
      </div>
      {validAnchor&&<small>第一周从 {actualStart}（周一）开始</small>}
    </section>}
    {(!group||showPlan)&&<section className="du-box du-plan">
      <h3>{group?'重新生成值日表':'安排第一轮值日'}</h3>
      <p>默认每周 5 个岗位，优先安排值日较少的同学，避开当周已知的请假和缺勤。人数不足时留空。</p>
      <div className="du-tools">{startField}
        <label>周数<select value={weeks} onChange={e=>setWeeks(Number(e.target.value))}>
          {[1,2,4,8,12,16,20].map(n=><option key={n} value={n}>{n} 周</option>)}
        </select></label>
        <button className="du-primary" disabled={!validAnchor||!canEdit||!active.size} onClick={generate}>生成轮值表</button>
      </div>
      {validAnchor&&<small>{actualStart}（周一） 至 {shiftDay(actualStart,weeks*7-1)}（周日）{group?' · 将替换现有全表':''}</small>}
    </section>}

    {group&&<section className="du-box">
      <div className="du-week">
        <button aria-label="上一周值日" disabled={!index} onClick={()=>jump(index-1)}><ChevronLeft/></button>
        <select value={index} aria-label="选择值日周" onChange={e=>jump(Number(e.target.value))}>
          {groups.map((g,i)=><option key={g.id} value={i}>{g.label} · {range(g)}</option>)}
        </select>
        <button aria-label="下一周值日" disabled={index>=groups.length-1} onClick={()=>jump(index+1)}><ChevronRight/></button>
        {locate(groups,today())>=0&&<button onClick={()=>jump(locate(groups,today()),today())}>今天</button>}
      </div>
      {!!date&&<>
        <div className="du-days">
          {dates.map(d=>{
            const specific=group.overrides?.[d]
            const n=issues(specific??group.members,active,conflicts(data,[d])).filter(Boolean).length
            return <button key={d} aria-label={d+' 值日'} aria-pressed={daily&&date===d} onClick={()=>jump(index,d)}>
              <small>{d===today()?'今天':'周'+weekday(d)}</small><b>{short(d)}</b>
              <span className={n?'warn':''}>{n?n+' 待补':specific?'已调':'正常'}</span>
            </button>
          })}
        </div>
        <div className="du-mode">
          <div>
            <button aria-pressed={daily} onClick={()=>select({week:index,date,daily:true})}>仅当天</button>
            <button aria-pressed={!daily} onClick={()=>select({week:index,date,daily:false})}>整周基础表</button>
          </div>
          <p>{daily?'仅修改 '+date+'，不影响其他日期。':'整周生效，保留 '+(7-baseDays.length)+' 天单独调整的名单。'}</p>
        </div>
      </>}
    </section>}

    {group&&<section className="du-box du-editor">
      <div className="du-toolbar">
        <div><h3>{daily?short(date)+' 周'+weekday(date):group.label} · {daily?(adjusted?'已单独调整':'沿用周表'):'基础值日安排'}</h3>
          <p>{rows.length} 个岗位 · {rows.length-missing} 人可到岗</p></div>
        <div className="du-tools">
          <button onClick={()=>void copy(false)}><Copy/>{daily?'复制当天':'复制本周'}</button>
          {daily&&adjusted&&<button disabled={!canEdit} onClick={()=>{
            if(confirm('清除 '+date+' 的单独调整，恢复本周基础安排？'))setGroup(revertDay(group,date),'已恢复当日排班')
          }}><RotateCcw/>恢复周表</button>}
        </div>
      </div>
      {missing>0?<div className="du-message warn">
        <AlertCircle/><span>{missing} 个岗位需要调整</span>
        <button className="du-primary" disabled={!canEdit} onClick={fill}><UserRoundCheck/>一键补位</button>
      </div>:rows.length>0&&<div className="du-message">
        <CheckCircle2/><span>{date?'当前安排无冲突':'绑定日期后可检查请假和考勤'}</span>
      </div>}
      <p className="du-guide">点姓名换人，选已排同学可互换。岗位可直接改名。{daily?'当天的调整会独立保留。':''}</p>
      <datalist id="du-job-options">{[...new Set(DUTY_ROLES)].map(role=><option key={role} value={role}/>)}</datalist>
      <div className="du-rows">
        {rows.map(({studentId:id,role},i)=>{
          const student=students.get(id)
          const warning=warnings[i]
          return <div className={'du-row'+(warning?' flagged':'')} key={i}>
            <span className="du-number">{String(i+1).padStart(2,'0')}</span>
            <input key={JSON.stringify([group.id,daily?date:null,id,role])} aria-label={'第'+(i+1)+'岗岗位'} disabled={!canEdit}
              list="du-job-options" maxLength={36} defaultValue={role}
              onKeyDown={e=>{
                if(e.key==='Escape')e.currentTarget.value=role
                if((e.key==='Enter'&&!e.nativeEvent.isComposing)||e.key==='Escape')e.currentTarget.blur()
              }}
              onBlur={e=>{
                const next=e.target.value.trim()||role
                e.target.value=next
                if(next!==role)change(rows.map((m,k)=>k===i?{...m,role:next}:m),'已更新岗位')
              }}/>
            <select aria-label={'第'+(i+1)+'岗值日生'} disabled={!canEdit} value={id}
              onChange={e=>{
                const next=e.target.value
                const swap=next&&rows.some(m=>m.studentId===next)
                change(assign(rows,i,next,available),!next?'已留空':swap?'已调换岗位':'已更换值日生')
              }}>
              <option value="">留空 · 待安排</option>
              {id&&!student&&<option value={id} disabled>已离班</option>}
              {data.students.map(s=>{
                const reason=blocked.get(s.id)
                const other=rows.findIndex(m=>m.studentId===s.id)
                const taken=other>=0&&other!==i
                return <option key={s.id} value={s.id} disabled={!!reason||!active.has(s.id)}>
                  {s.name}{s.studentNo?' · '+s.studentNo:''}{reason?'（'+reason+'）':taken?'（调换第'+(other+1)+'岗）':''}
                </option>
              })}
            </select>
            <span className="du-state">{warning||'可到岗'}</span>
            <button className="du-delete" aria-label={'删除第'+(i+1)+'岗'} title="删除岗位" disabled={!canEdit}
              onClick={()=>change(rows.filter((_,k)=>k!==i),'已删除岗位')}><Trash2/></button>
          </div>
        })}
      </div>
      <div className="du-tools du-bottom">
        <button disabled={!canEdit} onClick={()=>change([...rows,{role:'新岗位',studentId:''}],'已添加岗位')}><Plus/>添加岗位</button>
        <span role="status">{last}</span>
        <button disabled={!canEdit||undo?.after!==groups} title={undo?.action} onClick={undoLast}><Undo2/>撤销</button>
      </div>
    </section>}
  </div>

}
