import {FamilyIntro,FamilyDialog,FamilyActions,type FamilyMode} from '@/components/FamilyLeave'
import {stageOf} from '@/lib/family'
import {useState,useEffect} from 'react'
import {Link} from 'react-router'
import {toast} from 'sonner'
import {Plus,CalendarCheck,Check,ClipboardPaste,Clock3,Download,Smartphone,ArrowUpRight,SquarePen} from 'lucide-react'
import {Button} from '@/components/ui/button'
import {Dialog,DialogContent,DialogHeader,DialogTitle,DialogDescription,DialogFooter} from '@/components/ui/dialog'
import {useStore,uid,today} from '@/lib/store'
import type {LeaveRequest} from '@/lib/data'
import {dutyForDate,weekDates} from '@/lib/duty'
import {LeaveTimes} from '@/components/LeaveTimes'
import {stamp,from,expected,until,late,overlap,spanText,statusText,decodeHandoff,shareCode} from '@/lib/leave'

const blank=():LeaveRequest=>({id:'',studentId:'',type:'事假',start:today(),end:today(),startSlot:'早读',endSlot:'归寝',reason:'',expectedAt:today()+'T23:59',createdAt:today(),status:'待审批',source:'教师'})
const tabs=['待审批','外出交接','待销假','已批准','已销假','已驳回','全部','月度台账'] as const
type Tab=typeof tabs[number]
export default function Leave(){
  const {data,setData,studentById,state,period}=useStore()
  const params=new URLSearchParams(location.search)
  const [tab,choose]=useState<Tab>(params.get('tab')==='family'?'外出交接':params.get('tab')==='returns'?'待销假':params.get('tab')==='all'?'全部':'待审批')
  const [now,clock]=useState(stamp),[q,search]=useState(''),[form,edit]=useState<LeaveRequest|null>(()=>params.get('new')==='1'?blank():null)
  const [back,returning]=useState<LeaveRequest|null>(null),[when,pick]=useState(stamp)
  const [slip,open]=useState(false),[text,enter]=useState(''),[filter,find]=useState('')
  const [family,openFamily]=useState<FamilyMode|null>(()=>params.get('family')==='new'&&!period.archived?{page:'new'}:null)
  const [checked,checkGuardian]=useState(false)
  const [issue,warn]=useState('')
  useEffect(()=>{const tick=setInterval(()=>clock(stamp()),15000);return()=>clearInterval(tick)},[])
  const ready=state==='ready'&&!period.archived
  const waiting=data.leaves.filter(r=>r.status==='待审批')
  const active=data.leaves.filter(r=>r.status==='已批准'&&!r.returnedAt&&statusText(r,now)!=='历史已批')
  const overdue=active.filter(r=>late(r,now))
  const roster=data.students.filter(s=>s.status==='在读')
  const selected=(t:Tab)=>t==='外出交接'?waiting.filter(x=>x.handoff):t==='待销假'?active:t==='已销假'?data.leaves.filter(r=>r.returnedAt):t==='全部'?data.leaves:data.leaves.filter(r=>r.status===t)
  const rows=selected(tab).filter(r=>{const s=studentById(r.studentId);return !q.trim()||(s?.name+' '+s?.studentNo).includes(q.trim())})
    .sort((a,b)=>tab==='待销假'?Number(late(b,now))-Number(late(a,now))||(a.expectedAt??a.end).localeCompare(b.expectedAt??b.end):(b.createdAt||b.start).localeCompare(a.createdAt||a.start))
  function change(t:Tab){choose(t);search('')}
  function start(r:LeaveRequest){checkGuardian(false);warn('');edit({...r,expectedAt:r.expectedAt||expected(r)})}
  function conflict(r:LeaveRequest){
    return data.dutyGroups.flatMap(g=>g.start?weekDates(g.start):[]).filter(d=>d>=r.start&&d<=r.end&&(!r.returnedAt||d<r.returnedAt.slice(0,10))&&dutyForDate(data.dutyGroups,d)?.some(m=>m.studentId===r.studentId)).sort()
  }
  function save(row:LeaveRequest,approve=false){
    const old=data.leaves.find(r=>r.id===row.id)
    const report=(s:string)=>{if(form)warn(s);else toast.error(s)}
    if(!ready)return report('请先等待保存完成或切换到可编辑的学期。')
    if(row.id&&(!old||old.status!==row.status||old.returnedAt))return report('假条状态已更新，请关闭后重新核对。')
    if(old?.handoff||row.handoff)return report('外出申请请按家长微信交接步骤办理。')
    if((approve||row.status==='已批准')&&!checked)return report('请先核实监护人本人联系班主任及返校时间。')
    if(!roster.some(s=>s.id===row.studentId))return report('请选择在读学生。')
    if(!row.start||!row.end||from(row)>=until(row))return report('请检查日期和起止时段。')
    if(!row.expectedAt||row.expectedAt<=from(row))return report('预计返校时间必须晚于请假开始时间。')
    if(data.leaves.some(b=>overlap(row,b)))return report('该学生已有重叠的请假记录，请先核对。')
    const saved:LeaveRequest={...row,id:row.id||uid(),reason:row.reason.trim(),status:approve?'已批准':row.status,...(approve?{decidedAt:stamp()}:{}),...(checked?{guardianCheckedAt:stamp()}:{})}
    setData(d=>({...d,leaves:row.id?d.leaves.map(r=>r.id===row.id?saved:r):[saved,...d.leaves]}))
    edit(null);change(saved.status)
    if(saved.status==='已批准'&&conflict(saved).length)toast('与卫生值日重叠，请核对并安排替班。')
    else toast.success(approve?'已批准，请按预计时间核对返校。':row.id?'假条已更新':'已登记，等待老师审批。')
  }
  function finish(){
    if(!back||!ready)return
    const current=data.leaves.find(r=>r.id===back.id)
    if(!current||JSON.stringify(current)!==JSON.stringify(back)){warn('原假条已更新，请关闭窗口重新核对。');return}
    if(!when||when<from(back)||when>stamp()){warn('实际返校时间需在请假开始之后，且不能晚于现在。');return}
    setData(d=>({...d,leaves:d.leaves.map(r=>r.id===back.id&&r.status==='已批准'&&!r.returnedAt?{...r,returnedAt:when}:r)}))
    returning(null);change('已销假');toast.success('已销假，原始假条保留。实际出勤请在点名页核对。')
  }
  function receive(){
    const record=decodeHandoff(text)
    const match=roster.filter(s=>shareCode(s.id)===record?.code)
    if(!record||match.length!==1){warn('交接文字不完整或代号无法唯一识别，请让老师核实后手动代录。');return}
    const row={...blank(),studentId:match[0].id,start:record.start,startSlot:record.startSlot,end:record.end,endSlot:record.endSlot,expectedAt:expected(record),source:'离线交接' as const}
    open(false);start(row)
  }
  return <div className="cm-stack">
    <div className="cm-head"><div><h1 className="text-2xl font-bold">请假与销假</h1><p className="cm-info">先审批，再确认返校。逾期仅提醒，不会自动记旷课。</p></div>
      <div className="cm-row"><Link className="cm-link" to="/settings?tab=share"><Smartphone size={16}/>手机分享</Link>
      <Button variant="outline" onClick={()=>{open(true);warn('');enter('');find('')}}><ClipboardPaste/>离线交接</Button>
      <Button disabled={!ready} onClick={()=>start(blank())}><Plus/>代录请假</Button></div>
    </div>
    <FamilyIntro ready={ready} open={openFamily}/>
    {family&&<FamilyDialog mode={family} close={()=>openFamily(null)} saved={(row,more)=>{
      if(!more)openFamily(null)
      change(row.status==='待审批'?'外出交接':'待销假')
      if(row.status==='已批准'&&conflict(row).length)toast('已登记开条，与值日重叠，请核对并安排替班。')
      else toast.success(row.status==='已批准'?'已登记纸质假条，返校后请核实销假。':row.handoff?.relayedAt?'已记录转达，等待值班老师确认开条。':'已加入待转达，尚未发送任何消息。')
    }}/>}
    <div className="cm-kpis">{([['待审批',waiting.length],['待销假',active.length],['逾期待核实',overdue.length],['已销假',selected('已销假').length]] as const).map(([t,n])=>
      <button key={t} onClick={()=>change(t==='逾期待核实'?'待销假':t)} className={t==='逾期待核实'&&n?'warn':''}><span>{t}</span><b>{n}</b></button>)}</div>
    <section className="cm-pane">
      <div className="cm-head"><div className="cm-preset">{tabs.map(t=><button key={t} aria-pressed={t===tab} onClick={()=>change(t)}>{t}</button>)}</div>
        {tab!=='月度台账'&&<div className="cm-search"><input aria-label="搜索假条" type="search" placeholder="姓名或学号" value={q} onChange={e=>search(e.target.value)}/></div>}</div>
      {tab==='月度台账'?<Ledger/>:!rows.length?<div className="cm-quiet"><CalendarCheck size={30}/><b>{q?'没有匹配的学生':tab==='待审批'?'没有待审批的假条':'暂无相关记录'}</b>
        <p>{tab==='待审批'?'班干部提交后会在这里出现。请先核对学生和时段，再决定是否批准。':'可切换至「全部」查看其他时段。'}</p></div>:
      rows.map(r=>{
        const person=studentById(r.studentId),dates=conflict(r),label=r.status==='待审批'&&r.handoff?(r.handoff.relayedAt?'等开条确认':'待转达'):statusText(r,now)
        return <div className="cm-leave-row" key={r.id}>
          <div className="cm-head"><div className="cm-row"><strong>{person?.name||'原班学生'}</strong><small>{person?.studentNo}</small>
            <span className={'cm-status '+(late(r,now)?'late':r.status==='已批准'?'ok':'')}>{label}</span><span>{r.handoff?'外出':r.source==='班干部'&&r.status==='待审批'?'类型待核实':r.type}</span>
            {r.source&&r.source!=='教师'&&<span className="cm-status">{r.source}代录</span>}</div>
            <div className="cm-row">
              {r.status==='待审批'&&<>
                <Button disabled={!ready} variant="outline" size="sm" onClick={()=>{if(confirm('确认驳回这张假条？')){setData(d=>({...d,leaves:d.leaves.map(b=>b.id===r.id?{...b,status:'已驳回',decidedAt:stamp()}:b)}));toast('已驳回')}}}>驳回</Button>
                {!r.handoff&&r.source!=='班干部'&&<Button variant="outline" disabled={!ready} size="sm" onClick={()=>start(r)}><SquarePen/>修改</Button>}
                {!r.handoff&&<Button variant="outline" disabled={!ready} size="sm" onClick={()=>start(r)}>核对校内请假</Button>}
                <FamilyActions record={r} open={openFamily} ready={ready}/>
              </>}
              {r.status==='已批准'&&!r.returnedAt&&<>{r.handoff?<FamilyActions record={r} open={openFamily} ready={ready}/>:<Button disabled={!ready} size="sm" variant="outline" onClick={()=>start(r)}>修改 / 续假</Button>}
              <Button disabled={!ready||from(r)>now} size="sm" onClick={()=>{returning(r);pick(stamp());warn('')}}><Check/>确认返校</Button></>}
            </div>
          </div>
          <div className="cm-row"><span className={r.handoff&&late(r,now)?'cm-error':''}>{spanText(r)}</span>{!r.handoff&&r.expectedAt&&<span className={late(r,now)?'cm-error':''}>预计返校 {r.expectedAt.replace('T',' ')}</span>}
          {r.returnedAt&&<b className="cm-success">实际返校 {r.returnedAt.replace('T',' ')}</b>}</div>
          {r.handoff?<div className="fx-history"><small>监护人{r.handoff.kin} · 记录于 {r.handoff.verifiedAt.replace('T',' ')}</small>
            {r.handoff.relayedAt&&<small>已记转达 {r.handoff.relayedAt.slice(5).replace('T',' ')}</small>}
            {r.handoff.paperAt&&<small>已记开条 {r.handoff.paperAt.slice(5).replace('T',' ')}</small>}
            {r.status==='待审批'&&r.expectedAt&&r.expectedAt<=now&&<b className="cm-error">已到返校时间，请立即核实去向和开条情况</b>}
            {r.status==='待审批'&&stageOf(r)==='已转达'&&<em>未确认纸质条，不计入已批准</em>}</div>:
            <p>{r.reason||'事由请与学生或家长单独核实'} · {r.createdAt?r.createdAt+' 登记':'历史记录'}{r.guardianCheckedAt?' · 已核实监护人':''}</p>}
          {!!dates.length&&r.status!=='已驳回'&&<Link className="cm-link" to={'/seats?tab=duty&date='+dates[0]}>{dates[0]} 起有 {dates.length} 天值日重叠 · {r.status==='已批准'?'安排替班':'查看值日'} <ArrowUpRight size={15}/></Link>}
        </div>})}
    </section>
    <Dialog open={!!form} onOpenChange={v=>{if(!v)edit(null)}}><DialogContent className="cm-dialog">
      <DialogHeader><DialogTitle>{form?.id?form.status==='已批准'?'修改或续假':'核对请假申请':'代录请假'}</DialogTitle><DialogDescription>仅用于校内考勤，不能作为出校凭证。离校申请请使用「家长微信 · 外出」。</DialogDescription></DialogHeader>
      {form&&<div className="cm-fields cm-stack">
        {form.source!=='教师'&&<p className="cm-info">请先核对身份与时段，选择正确类型，确认已按学校流程核实。</p>}
        <div className="cm-cols"><label>学生<select aria-label="请假学生" disabled={!!form.id} value={form.studentId} onChange={e=>{checkGuardian(false);edit({...form,studentId:e.target.value})}}><option value="">请选择</option>
          {roster.map(s=><option value={s.id} key={s.id}>{s.name} · {s.studentNo}</option>)}</select></label>
        <label>请假类型<select value={form.type} onChange={e=>edit({...form,type:e.target.value as LeaveRequest['type']})}>{['事假','病假','公假'].map(t=><option key={t}>{t}</option>)}</select></label></div>
        <LeaveTimes value={form} onChange={v=>{checkGuardian(false);edit({...form,...v,expectedAt:expected(v)})}}/>
        <label>预计返校时间<input type="datetime-local" value={form.expectedAt||''} min={from(form)} onChange={e=>{checkGuardian(false);edit({...form,expectedAt:e.target.value})}}/></label>
        <label>请假事由（选填）<textarea maxLength={400} value={form.reason} onChange={e=>edit({...form,reason:e.target.value})} placeholder="只记必要信息，不填写详细病情或证件号码"/></label>
        <label className="fx-check"><input type="checkbox" checked={checked} onChange={e=>checkGuardian(e.target.checked)}/>我已核实担任监护人的爸爸或妈妈本人向班主任申请，时间无误。这里只登记校内考勤。</label>
        {issue&&<p className="cm-error" role="alert">{issue}</p>}
        <DialogFooter><Button variant="outline" onClick={()=>edit(null)}>取消</Button>
          <Button disabled={!ready} variant="outline" onClick={()=>save(form)}>{form.id?'保存修改':'提交'}</Button>
          {form.status==='待审批'&&<Button disabled={!ready} onClick={()=>save(form,true)}>核实并批准</Button>}</DialogFooter>
      </div>}
    </DialogContent></Dialog>
    <Dialog open={!!back} onOpenChange={v=>{if(!v)returning(null)}}><DialogContent className="cm-dialog"><DialogHeader><DialogTitle>确认返校并销假</DialogTitle>
      <DialogDescription>{back&&studentById(back.studentId)?.name} · {back&&spanText(back)}。只在已核实本人返校后操作。</DialogDescription></DialogHeader>
      <div className="cm-fields"><label>实际返校时间<input type="datetime-local" min={back?from(back):undefined} max={now} value={when} onChange={e=>pick(e.target.value)}/></label></div>
      {issue&&<p role="alert" className="cm-error">{issue}</p>}
      <DialogFooter><Button variant="outline" onClick={()=>returning(null)}>取消</Button><Button onClick={finish}>确认销假</Button></DialogFooter>
    </DialogContent></Dialog>
    <Dialog open={slip} onOpenChange={open}><DialogContent className="cm-dialog">
      <DialogHeader><DialogTitle>离线交接</DialogTitle><DialogDescription>不在同一网络时，单独发送空白工具和学生代号。班干部把生成的文字私发给你，你在这里核对后录入。不会自动联网。</DialogDescription></DialogHeader>
      <a className="cm-link" href="/leave-slip.html" download="班干部请假交接单.html"><Download size={16}/>下载离线填写工具</a>
      <div className="cm-fields cm-stack"><label>查学生代号<input type="search" placeholder="输入姓名或学号" value={filter} onChange={e=>find(e.target.value)}/></label>
        {filter.trim()&&<div className="cm-soft">{roster.filter(s=>(s.name+s.studentNo).includes(filter.trim())).slice(0,5).map(s=><div key={s.id} className="cm-head"><span>{s.name} · {s.studentNo}</span><b>{shareCode(s.id)}</b></div>)}</div>}
        <label>粘贴交接文字<textarea value={text} onChange={e=>enter(e.target.value)} placeholder={'请假单 S123456 '+today()+' 早读 '+today()+' 上午'}/></label>
        <small>手机若不能打开 HTML，也可按上面的格式发纯文字。代号仅供查找，不代表身份验证。</small></div>
      {issue&&<p role="alert" className="cm-error">{issue}</p>}
      <DialogFooter><Button variant="outline" onClick={()=>open(false)}>取消</Button><Button onClick={receive}>预览核对</Button></DialogFooter>
    </DialogContent></Dialog>
  </div>
}
function Ledger(){
  const {data}=useStore()
  const [month,choose]=useState(today().slice(0,7))
  const start=month+'-01',end=month+'-31'
  const rows=data.students.map(s=>{
    const mine=data.leaves.filter(l=>l.studentId===s.id&&l.status==='已批准'&&month&&l.start<=end&&until(l)>start+'T00:00')
    const days=new Map<string,Set<number>>()
    for(const r of mine){
      const dt=new Date(start)
      while(dt.toISOString().slice(0,7)===month){
        const day=dt.toISOString().slice(0,10)
        for(const [i,time] of ['00:00','08:00','12:00','18:00','21:00'].entries()){
          if(from(r)<day+'T'+['08:00','12:00','18:00','21:00','24:00'][i]&&until(r)>day+'T'+time){
            const covered=days.get(day)??new Set<number>()
            covered.add(i);days.set(day,covered)
          }
        }
        dt.setUTCDate(dt.getUTCDate()+1)
      }
    }
    return {s,mine,days:days.size,periods:[...days.values()].reduce((n,d)=>n+d.size,0)}
  }).filter(r=>r.mine.length).sort((a,b)=>b.periods-a.periods)
  return <><div className="cm-fields"><label>台账月份<input type="month" value={month} onChange={e=>choose(e.target.value)}/></label></div>
    <p>按已批准的假期统计，跨月截取当月，提前销假截到返校时。涉及天数为去重自然日，半天请假不会折成全天时长。</p>
    <div className="cm-scroll"><table className="cm-table"><thead><tr>{['姓名','次数','事假','病假','公假','涉及天数','涉及时段','已销假'].map(t=><th key={t}>{t}</th>)}</tr></thead>
      <tbody>{rows.map(({s,mine,days,periods})=><tr key={s.id}><td>{s.name}</td><td>{mine.length}</td>{['事假','病假','公假'].map(t=><td key={t}>{mine.filter(r=>r.type===t).length}</td>)}<td>{days}</td><td>{periods}</td><td>{mine.filter(r=>r.returnedAt).length}</td></tr>)}</tbody></table></div>
    {!rows.length&&<p>本月没有已批准的假条</p>}
    <small className="cm-row"><Clock3 size={14}/> 每天按早读、上午、下午、晚自习、归寝五个时段统计。</small></>
}
