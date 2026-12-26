import {useState} from 'react'
import {Link} from 'react-router'
import {ArrowRight,Check,ClipboardPaste,Copy,Download,Forward,Inbox,MessageCircle,NotebookTabs,Send,ShieldCheck,TicketCheck} from 'lucide-react'
import {toast} from 'sonner'
import type {LeaveRequest} from '@/lib/data'
import {useStore,uid} from '@/lib/store'
import {stamp,overlap} from '@/lib/leave'
import {listFor,dutySummary,type ListType,advanceFamily,familyNotice,fromFamily,leaveBounds,parseFamily,relayText,splitMessages,stageOf,type RequestFields,type Stage} from '@/lib/family'
import {Dialog,DialogContent,DialogHeader,DialogTitle,DialogDescription,DialogFooter} from '@/components/ui/dialog'
import {Button} from '@/components/ui/button'
import './family.css'

export type FamilyMode={page:'new'|'notice'|'relay'|'paper';record?:LeaveRequest}
const empty=():RequestFields=>({studentId:'',kin:'',depart:'',deadline:''})
const notes:Record<Stage,string>={
 '待转达':'还没转发，先保留待转达',
 '已转达':'我已亲自转达，等值班老师开条',
 '已开条':'我已转达，并确认值班老师已开纸质条'
}

function CopyBlock({text,label}:{text:string;label:string}){
 const [done,mark]=useState('')
 async function copy(){
  try{await navigator.clipboard.writeText(text);mark(text);toast.success('已复制，需自行粘贴发送。')}
  catch{const area=document.getElementById('family-out') as HTMLTextAreaElement|null;area?.focus();area?.select();toast('请长按或按 Ctrl+C 复制所选文字。')}
 }
 return <div className="fx-copy"><textarea id="family-out" aria-label={label+'预览'} rows={Math.min(9,Math.max(3,text.split('\n').length+1))} value={text} readOnly onFocus={e=>e.target.select()}/>
  <Button type="button" variant="outline" onClick={copy}>{done===text?<Check/>:<Copy/>}{done===text?'已复制 · 再次复制':label}</Button></div>
}
export function FamilyToday(){
 const {data,period}=useStore()
 if(period.archived||!data.students.length)return null
 const rows=data.leaves.filter(x=>x.handoff&&x.status==='待审批')
 const send=rows.filter(x=>!x.handoff?.relayedAt).length
 const next=data.leaves.filter(x=>x.status==='已批准'&&x.handoff&&!x.returnedAt&&x.expectedAt).map(x=>x.expectedAt!).sort()[0]
 if(!rows.length&&!next)return null
 return <div className="fx-today"><MessageCircle size={19}/><strong>外出请假</strong>
   {rows.length>0&&<Link to="/leave?tab=family">{send>0&&'待转达 '+send+' 人　'}{rows.length>send&&'等开条确认 '+(rows.length-send)+' 人'}<ArrowRight size={15}/></Link>}
   {next&&<Link to="/leave?tab=returns">{stamp()>=next?'已到时间，核实返校':'最早应返校'} {next.slice(5).replace('T',' ')}<ArrowRight size={15}/></Link>}
 </div>
}
export function FamilyIntro({open,ready}:{open:(m:FamilyMode)=>void;ready:boolean}){
 const [batch,openList]=useState(false)
 return <section className="fx-entry">
  {batch&&<DutyBatch close={()=>openList(false)}/>}
  <div className="fx-icon"><MessageCircle size={25}/></div>
  <div className="fx-text"><b>家长微信请假</b><p>爸爸或妈妈作为监护人私发班主任，班主任核实转达，值班老师开纸质条。周末可先在微信办，回校再补登。</p></div>
  <div className="fx-buttons">
    <Button variant="outline" onClick={()=>openList(true)}><Forward/>值班清单</Button>
    <Button variant="outline" onClick={()=>open({page:'notice'})}><NotebookTabs/>家长模板</Button>
    <Button disabled={!ready} onClick={()=>open({page:'new'})}><ClipboardPaste/>粘贴家长微信</Button>
  </div>
 </section>
}
export function FamilyDialog({mode,close,saved}:{mode:FamilyMode;close:()=>void;saved:(row:LeaveRequest,more:boolean)=>void}){
 const {data,period,state,setData,studentById}=useStore()
 const original=mode.record
 const ready=state==='ready'&&!period.archived
 const roster=data.students.filter(s=>s.status==='在读')
 const className=data.classInfo.className
 const [raw,write]=useState(''),[more,queue]=useState<ReturnType<typeof parseFamily>[]>([])
 const [feedback,show]=useState<string[]>([]),[ask,request]=useState('')
 const [blocked,block]=useState(false)
 const [fields,set]=useState<RequestFields>(()=>original?{studentId:original.studentId,kin:original.handoff?.kin||'',depart:original.departAt||'',deadline:original.handoff?original.expectedAt||'':''}:empty())
 const [verified,verify]=useState(false),[step,move]=useState<Stage>((original&&stageOf(original))||'待转达')
 const [error,warn]=useState(''),[ack,tick]=useState(false),[merge,bind]=useState<LeaveRequest|null>(null)
 const kin=fields.kin
 const span=leaveBounds(fields.depart,fields.deadline)
 const existing=fields.studentId&&span?data.leaves.filter(x=>x.id!==original?.id&&overlap({...span,studentId:fields.studentId},x)):[]
 const attach=existing.length===1&&!existing[0].handoff&&existing[0].status==='待审批'&&!original?existing[0]:undefined
 const owner=studentById(original?.studentId||'')
 function fill(item:ReturnType<typeof parseFamily>,rest:ReturnType<typeof parseFamily>[]){
   const mismatch=!!original&&original.studentId!==item.fields.studentId
   set({...item.fields,studentId:original?.studentId??item.fields.studentId})
   queue(rest);show([...item.warnings,...(mismatch?['与原记录不一致或无法唯一核对学生，请先核实。']:[])])
   block(item.wrongClass||mismatch);request(item.ask);verify(false);bind(null);tick(false);warn('');write('')
   move(original?.handoff?.paperAt?'已开条':'待转达')
 }
 function extract(){
   const chunks=splitMessages(raw)
   if(!chunks.length||chunks.length>30||original&&chunks.length>1){warn(original?'请一次只核对这名学生的一条申请。':'一次可核对 1 至 30 条申请，每条以【外出请假】开头。');return}
   const parsed=chunks.map(t=>parseFamily(t,className,roster))
   fill(parsed[0],parsed.slice(1))
 }
 function adjust(change:Partial<RequestFields>){
  set({...fields,...change});verify(false);warn('');bind(null);tick(false)
  if(!original?.handoff?.paperAt)move('待转达')
 }
 function persist(row:LeaveRequest,prior?:LeaveRequest){
   if(!ready)throw Error('请等保存完成，或切回可编辑学期。')
   const active=roster.find(s=>s.id===row.studentId)
   if(!active)throw Error('学生不在当前在读名册中，请重新核对。')
   if(prior&&JSON.stringify(data.leaves.find(r=>r.id===prior.id))!==JSON.stringify(prior))throw Error('原记录有新变化，请关闭后重新核对。')
   if(data.leaves.some(x=>overlap(row,x)))throw Error('这段时间存在另一张假条，请先核对。')
   setData(prev=>({...prev,leaves:prior?prev.leaves.map(r=>r.id===prior.id?row:r):[row,...prev.leaves]}))
   const [next,...rest]=more
   saved(row,!!next)
   if(next)fill(next,rest)
 }
 function record(){
   try{
    if(!className.trim())throw Error('请先在数据与设置填写班级名称。')
    if(raw.trim())throw Error('请先识别新消息或清空输入框。')
    if(blocked)throw Error('消息与当前记录不符，请清空重填或切换到正确班级。')
    if(!roster.some(s=>s.id===fields.studentId))throw Error('请选择在读学生。')
    if(step!=='待转达'&&!ack)throw Error('请核对已经实际完成的步骤。')
    if(merge&&(!attach||JSON.stringify(merge)!==JSON.stringify(attach)))throw Error('原代录已变化，请重新核对。')
    const prior=original||merge||undefined
    const row=fromFamily(fields,step,verified,stamp(),uid(),data.leaves,prior)
    persist(row,prior)
   }catch(e){warn((e as Error).message)}
 }
 function advance(){
   try{
    if(!original||!ack)throw Error('请先核对实际交接进度。')
    persist(advanceFamily(original,stamp(),mode.page==='relay'?'已转达':'已开条'),original)
   }catch(e){warn((e as Error).message)}
 }
 const title=mode.page==='notice'?'发给家长的请假格式':mode.page==='relay'?'转达给值班老师':mode.page==='paper'?'确认纸质假条':original?.handoff?'重新核对外出时间':original?'核对家长申请':'登记家长微信'
 const hint=mode.page==='notice'?'把空白格式发到家长群。请家长填好后私发班主任，不在群内公开学生行程。':mode.page==='new'?'可直接填下方四项，或粘贴标准消息。仅保存核对后的字段，不保存微信原文。':'请按实际情况登记。复制文字不会发送微信，也不会改变审批状态。'
 return <Dialog open onOpenChange={v=>{if(!v&&(!more.length||confirm('还有未核对的消息。关闭将清空未保存内容，确定关闭？')))close()}}><DialogContent className="cm-dialog fx-dialog">
  <DialogHeader><DialogTitle>{title}</DialogTitle><DialogDescription>{hint}</DialogDescription></DialogHeader>
  {mode.page==='notice'?<>
    <CopyBlock text={familyNotice(className)} label="复制家长群通知"/>
    <a href="/parent-leave.html" className="cm-link" download="家长外出请假填写助手.html"><Download size={17}/>下载空白填写助手</a>
    <p className="fx-help">家长不用安装应用。手机打不开 HTML 文件时，照抄通知中的五项即可。请勿用学生转述、截图或代录替代监护人本人联系。</p>
  </>:mode.page==='new'?<>
    {more.length>0&&<div className="fx-progress"><Inbox size={16}/>另有 {more.length} 条待核对，每条都需要单独确认。<button className="cm-link" onClick={()=>{if(confirm('跳过将清空本条未保存的内容，继续？'))fill(more[0],more.slice(1))}}>跳过本条</button></div>}
    {more.length===0&&<div className="fx-paste"><textarea aria-label="家长微信原文" rows={3} maxLength={15000} autoComplete="off" placeholder={'粘贴一条或多条家长申请，每条以【外出请假】开头。\n非标准消息请按原文手动填，勿粘贴完整聊天记录。'} value={raw} onChange={e=>{write(e.target.value);warn('');verify(false);tick(false)}}/>
      <div className="cm-row"><Button variant="outline" size="sm" disabled={!raw.trim()} onClick={extract}><ClipboardPaste/>识别并清空原文</Button>
      <button className="cm-link" onClick={()=>fill({fields:empty(),warnings:[],ask:'',wrongClass:false},[])}>清空重填</button></div>
    </div>}
    {feedback.length>0&&<div className="fx-alert" role="status">{feedback.join('。')}{ask&&<CopyBlock text={ask} label="复制补问家长的话"/>}</div>}
    <div className="cm-fields fx-fields">
      <label>学生<select aria-label="外出学生" disabled={!!original} value={fields.studentId} onChange={e=>adjust({studentId:e.target.value})}><option value="">核对姓名与学号</option>{roster.map(s=><option key={s.id} value={s.id}>{s.name} · {s.studentNo} {s.sourceClass||''}</option>)}</select></label>
      <label>发消息的监护人<select aria-label="发消息的监护人" value={kin} onChange={e=>adjust({kin:e.target.value as RequestFields['kin']})}><option value="">请选择</option><option>爸爸</option><option>妈妈</option></select></label>
      <label>离校时间<input aria-label="离校时间" type="datetime-local" value={fields.depart} onChange={e=>adjust({depart:e.target.value})}/></label>
      <label>最晚返校时间<input aria-label="最晚返校时间" type="datetime-local" min={fields.depart} value={fields.deadline} onChange={e=>adjust({deadline:e.target.value})}/></label>
    </div>
    {existing.length>0&&(attach?<label className="fx-check fx-alert"><input type="checkbox" checked={!!merge} onChange={e=>{bind(e.target.checked?attach:null);warn('')}}/>同一时段已有{attach.source||'老师'}代录。核对后合并到原申请，保留原编号。</label>:<p className="cm-error">与已有假条时间重叠，请先核对原记录。</p>)}
    <div className="cm-fields"><label>现在办到哪一步了<select aria-label="交接进度" value={step} disabled={!!original?.handoff?.paperAt} onChange={e=>{move(e.target.value as Stage);tick(false);warn('')}}>{(Object.keys(notes) as Stage[]).map(k=><option key={k} value={k}>{notes[k]}</option>)}</select></label></div>
    <label className="fx-check"><input type="checkbox" checked={verified} onChange={e=>{verify(e.target.checked);warn('')}}/>我已按学校登记信息核实，确为该生父母中的监护人本人向我提出申请，离校和返校时间无误。</label>
    {step!=='待转达'&&<label className="fx-check"><input type="checkbox" checked={ack} onChange={e=>{tick(e.target.checked);warn('')}}/>{step==='已开条'?'我已亲自转达，并确认值班老师已按上述时间开具纸质假条。':'我已亲自将这条申请转达给值班老师。'}</label>}
  </>:<>
    <div className="fx-progress"><ShieldCheck size={18}/>{owner?.name} · {original?.departAt?.replace('T',' ')} 离校，{original?.expectedAt?.replace('T',' ')} 前返校</div>
    {mode.page==='relay'?<>
      <p className="fx-help">按校规向指定值班老师转发已核实的家长原消息。需要补充说明时可复制下方文字，请避免转发无关聊天内容。</p>
      <CopyBlock text={relayText(className,owner?.name||'',original?.departAt||'',original?.expectedAt||'')} label="复制转达说明"/>
    </>:<p className="fx-help">请以值班老师确认已开出的纸质假条为准。没有收到确认时保留待办，不能凭微信申请、截图或本页面放行。</p>}
    <label className="fx-check"><input type="checkbox" checked={ack} onChange={e=>{tick(e.target.checked);warn('')}}/>{mode.page==='relay'?'我已亲自转达给本次值班老师。':'我已确认值班老师开具了纸质假条，并核对返校时间。'}</label>
  </>}
  {error&&<p role="alert" className="cm-error">{error}</p>}
  <DialogFooter>
    <Button variant="outline" onClick={()=>{if(!more.length||confirm('关闭会清空尚未处理的消息，确定关闭？'))close()}}>{mode.page==='notice'?'关闭':'暂不处理'}</Button>
    {mode.page==='new'&&<Button disabled={!ready||blocked||!!raw.trim()||!verified||(step!=='待转达'&&!ack)||!!existing.length&&!merge} onClick={record}><Check/>{more.length?'保存并核对下一条':step==='待转达'?'保存到待转达':step==='已转达'?'登记已转达':'登记已开纸质条'}</Button>}
    {mode.page==='relay'&&<Button disabled={!ack||!ready} onClick={advance}><Send/>确认已转达</Button>}
    {mode.page==='paper'&&<Button disabled={!ack||!ready} onClick={advance}><TicketCheck/>登记已开纸质条</Button>}
  </DialogFooter>
 </DialogContent></Dialog>
}
export function FamilyActions({record,open,ready}:{record:LeaveRequest;open:(mode:FamilyMode)=>void;ready:boolean}){
 const stage=stageOf(record)
 return <>
   <Button disabled={!ready} size="sm" variant="outline" onClick={()=>open({page:'new',record})}>{record.handoff?'更正 / 续假':'家长微信 · 外出'}</Button>
   {stage==='待转达'&&<Button disabled={!ready} size="sm" onClick={()=>open({page:'relay',record})}><Forward/>转达值班老师</Button>}
   {stage==='已转达'&&<Button disabled={!ready} size="sm" onClick={()=>open({page:'paper',record})}><TicketCheck/>确认开条</Button>}
 </>
}

export function DutyBatch({close}:{close:()=>void}){
 const {data,state,period,setData}=useStore()
 const ready=state==='ready'&&!period.archived
 const [kind,choose]=useState<ListType>('待转达')
 const [date,dateChange]=useState(()=>stamp().slice(0,10))
 const [selection,pick]=useState<LeaveRequest[]>([])
 const [ack,tick]=useState(false)
 const rows=listFor(data.leaves,kind,date)
 const days=[...new Set(data.leaves.filter(r=>r.handoff&&(kind==='待返校'?r.status==='已批准'&&!r.returnedAt:r.status==='待审批'&&stageOf(r)===(kind==='等开条'?'已转达':'待转达'))).map(r=>kind==='待返校'?r.expectedAt!.slice(0,10):r.start))].sort()
 const unchanged=selection.every(orig=>rows.some(r=>r.id===orig.id&&JSON.stringify(orig)===JSON.stringify(r)))
 const text=unchanged?dutySummary(kind,date,data.classInfo.className,selection,data.students):''
 function select(value:LeaveRequest[]){pick(value);tick(false)}
 function advance(){
   if(kind!=='待转达'||!ready||!ack||!unchanged||!text)return
   const now=stamp()
   try{
     const changes=new Map(selection.map(r=>[r.id,advanceFamily(r,now,'已转达')]))
     setData(d=>({...d,leaves:d.leaves.map(r=>changes.get(r.id)||r)}))
     toast.success('已记录 '+selection.length+' 条转达。请逐一核实纸质条。')
     close()
   }catch(e){toast.error((e as Error).message)}
 }
 return <Dialog open onOpenChange={v=>{if(!v)close()}}><DialogContent className="cm-dialog fx-dialog">
   <DialogHeader><DialogTitle>值班交接清单</DialogTitle><DialogDescription>只勾选同一位值班老师负责的学生。请私发给本人，清单不能代替家长原申请、班主任转达或纸质假条。</DialogDescription></DialogHeader>
   <div className="cm-fields fx-fields">
    <label>核对内容<select value={kind} onChange={e=>{choose(e.target.value as ListType);select([])}}>{['待转达','等开条','待返校'].map(k=><option key={k}>{k}</option>)}</select></label>
    <label>{kind==='待返校'?'应返校日期':'离校日期'}<input aria-label="清单日期" type="date" value={date} onChange={e=>{dateChange(e.target.value);select([])}}/></label>
   </div>
   {days.length>0&&<div className="cm-row">{days.filter(d=>d!==date).sort((a,b)=>Math.abs(Date.parse(a)-Date.parse(date))-Math.abs(Date.parse(b)-Date.parse(date))).slice(0,4).map(d=><button className="cm-link" key={d} onClick={()=>{dateChange(d);select([])}}>{d}</button>)}</div>}
   {!rows.length?<p className="fx-help">当天没有符合条件的外出记录。待转达和等开条按离校日查，待返校按应返校日查。</p>:
    <div className="fx-selection">{rows.map(r=>{
      const s=data.students.find(v=>v.id===r.studentId)
      const duplicate=!s||s.status!=='在读'||data.students.filter(p=>p.status==='在读'&&p.name.trim()===s.name.trim()).length>1
      return <label key={r.id} className="fx-check"><input type="checkbox" disabled={duplicate} checked={selection.some(x=>x.id===r.id)} onChange={e=>select(e.target.checked?[...selection,r]:selection.filter(x=>x.id!==r.id))}/><span>{s?.name||'原班学生'} <small>{r.departAt?.slice(5).replace('T',' ')} 离校，{r.expectedAt?.slice(5).replace('T',' ')} 前返校</small>{duplicate&&<small> · 同名或不在读，请单独确认</small>}</span></label>
    })}</div>}
   {!unchanged&&<p className="cm-error">原记录已更新，请重新选择。</p>}
   {text&&<CopyBlock text={text} label="复制值班清单"/>}
   {text&&kind==='待转达'&&<label className="fx-check"><input type="checkbox" checked={ack} onChange={e=>tick(e.target.checked)}/>我已核对并亲自向指定值班老师逐条转达这 {selection.length} 条申请。</label>}
   <DialogFooter><Button variant="outline" onClick={close}>关闭清单</Button>
     {kind==='待转达'&&<Button disabled={!ready||!text||!ack} onClick={advance}>仅记录已转达</Button>}
   </DialogFooter>
 </DialogContent></Dialog>
}
