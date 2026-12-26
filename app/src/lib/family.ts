import type {LeaveRequest,LeaveSlot,Student} from './data'
import {overlap,slots} from './leave.ts'

export type Kin='爸爸'|'妈妈'
export type Stage='待转达'|'已转达'|'已开条'
export interface RequestFields{
  studentId:string
  kin:Kin|''
  depart:string
  deadline:string
}
export function checkMoment(raw:string){
  if(!/^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d$/.test(raw)||raw.slice(0,4)==='0000')return false
  const date=new Date(raw+'Z')
  return Number.isFinite(date.getTime())&&date.toISOString().slice(0,16)===raw
}
export function leaveBounds(depart:string,deadline:string){
  if(!checkMoment(depart)||!checkMoment(deadline)||depart>=deadline)return null
  // End is exclusive. A deadline exactly at noon belongs to the morning.
  const end=new Date(Date.parse(deadline+'Z')-60000).toISOString().slice(0,16)
  const period=(s:string):LeaveSlot=>slots[['08:00','12:00','18:00','21:00','24:00'].findIndex(v=>s.slice(11)<v)]
  return {start:depart.slice(0,10),end:end.slice(0,10),startSlot:period(depart),endSlot:period(end),departAt:depart,expectedAt:deadline}
}
export const labelMoment=(v:string)=>v.replace('T',' ')
const clean=(s:string)=>s.replace(/[\s\u202a-\u202e\u2066-\u2069]+/g,' ').trim()
const heading='【外出请假】'
export function familyNotice(className:string){
 return ['各位家长，孩子需要外出时，请担任监护人的爸爸或妈妈本人按下面格式私发班主任。周末有外出计划的家庭可提前告知，尽量一次写全，不要在群里发孩子信息。紧急情况仍按学校规定及时联系。','',
 heading,'班级：'+clean(className),'学生：填写姓名','监护人：爸爸或妈妈（二选一）','离校：年-月-日 时:分','返校：年-月-日 时:分 前','',
 '请用完整日期和24小时制。班主任核实并转达、值班老师按校规开具纸质假条后方可离校。此消息不作放行凭证。'].join('\n')
}
export function relayText(className:string,name:string,depart:string,deadline:string){
 if(!leaveBounds(depart,deadline)||!clean(name)||!clean(className))return ''
 return ['【外出请假转达 · 请按校规核实开条】','班级：'+clean(className),'学生：'+clean(name),'离校：'+labelMoment(depart),'返校：'+labelMoment(deadline)+' 前','我已收到并核实监护人本人向班主任提出的申请。请核对后开具纸质假条，开好请告知。此消息不作放行凭证。'].join('\n')
}
export function stageOf(r:LeaveRequest):Stage|''{
 return !r.handoff?'':r.handoff.paperAt?'已开条':r.handoff.relayedAt?'已转达':'待转达'
}
export function splitMessages(value:string){
 const trimmed=value.trim()
 if(!trimmed)return []
 const mark=trimmed.indexOf(heading)
 if(mark<0)return [trimmed]
 return trimmed.slice(mark).split(heading).map(v=>v.trim()).filter(Boolean)
}
function parseTime(value:string){
 const m=value.trim().replace(/(?:以?前)?(?:返校)?[。.]?$/,'').trim()
  .match(/^(\d{4})[-/.年](\d{1,2})[-/.月](\d{1,2})日?[ T]+(\d{1,2}):(\d{2})$/)
 if(!m)return ''
 const [,year,mo,d,h,minute]=m
 const pad=(v:string)=>v.padStart(2,'0')
 const s=year+'-'+pad(mo)+'-'+pad(d)+'T'+pad(h)+':'+minute
 return checkMoment(s)?s:''
}
export function parseFamily(raw:string,className:string,students:Student[]){
 const values=new Map<string,string>(),dups=new Set<string>()
 // Never infer a missing time, a parent, or a student from free narrative.
 const src=raw.normalize('NFKC').replaceAll(heading,'\n').replace(/[\u200b-\u200d\ufeff]/g,'').replace(/(班级|学生姓名|学生|姓名|监护人|离校时间|离校|返校时间|返校)\s*:/g,'\n$1:')
 const map:Record<string,string>={'学生姓名':'学生','姓名':'学生','离校时间':'离校','返校时间':'返校'}
 for(const piece of src.split(/[\r\n,;]+/)){
  const match=piece.trim().match(/^(班级|学生姓名|学生|姓名|监护人|离校时间|离校|返校时间|返校)\s*:\s*(.+?)$/)
  if(!match)continue
  const key=map[match[1]]||match[1]
  if(values.has(key))dups.add(key)
  values.set(key,match[2].trim())
 }
 const get=(k:string)=>dups.has(k)?'':values.get(k)||''
 const name=get('学生'),kin=get('监护人'),depart=parseTime(get('离校')),deadline=parseTime(get('返校'))
 const matches=students.filter(s=>s.status==='在读'&&s.name.trim().normalize('NFKC')===name)
 const wrong=get('班级')!==className.trim().normalize('NFKC')
 const warnings:string[]=[],missing:string[]=[]
 if(dups.size)warnings.push('有重复字段，请逐条核对')
 if(wrong)warnings.push(get('班级')?'班级不符，请切换到正确班级后再核对':'未识别班级，请确认所在班级')
 if(matches.length>1)warnings.push('有同名学生，请核对学号后手动选择')
 if(name&&matches.length===0)warnings.push('未匹配到在读学生，请核对原消息')
 const fields:RequestFields={studentId:!wrong&&matches.length===1?matches[0].id:'',kin:kin==='爸爸'||kin==='妈妈'?kin:'',depart,deadline}
 if(!get('班级'))missing.push('班级')
 if(!name)missing.push('学生姓名')
 if(!fields.kin)missing.push('监护人身份（爸爸或妈妈）')
 if(!depart)missing.push('离校的日期和时间')
 if(!deadline)missing.push('最晚返校的日期和时间')
 if(depart&&deadline&&depart>=deadline)warnings.push('返校必须晚于离校，请核对是否跨天')
 if(missing.length)warnings.push('请补全'+missing.join('、'))
 const ask=missing.length?'家长您好，请由担任监护人的爸爸或妈妈本人私发班主任，补充'+missing.join('、')+'。时间请写全年月日和几点几分，谢谢。':''
 return {fields,warnings,ask,wrongClass:wrong&&!!get('班级')}
}
export function fromFamily(fields:RequestFields,step:Stage,verified:boolean,now:string,uid:string,all:LeaveRequest[],prior?:LeaveRequest):LeaveRequest{
 const {studentId,kin,depart,deadline}=fields,span=leaveBounds(depart,deadline)
 if(!studentId)throw Error('请选择在读学生。')
 if(kin!=='爸爸'&&kin!=='妈妈')throw Error('请核实发消息的是哪位监护人。')
 if(!span)throw Error('请填写准确的离校和返校时间，返校必须晚于离校。')
 if(!verified)throw Error('请先通过学校登记的联系方式核实家长本人发给班主任的申请。')
 if(!checkMoment(now)||!['待转达','已转达','已开条'].includes(step))throw Error('请核对电脑时间和处理进度。')
 if(prior&&(prior.studentId!==studentId||prior.returnedAt||prior.status==='已驳回'||(!prior.handoff&&prior.status!=='待审批')))throw Error('请重新核对原假条。')
 if(prior?.status==='已批准'&&step!=='已开条')throw Error('已开条的假期变更须重新核实监护人申请和纸质假条。')
 if(prior?.handoff?.relayedAt&&step==='待转达'&&prior.departAt===depart&&prior.expectedAt===deadline&&prior.handoff.kin===kin)throw Error('已经确认转达，不可重复退回。')
 const same=prior?.departAt===depart&&prior?.expectedAt===deadline&&prior?.handoff?.kin===kin
 const old=same?prior?.handoff:undefined
 const row:LeaveRequest={id:prior?.id||uid,studentId,type:prior?.type||'事假',source:prior?.source||'教师',reason:prior?.reason||'',createdAt:prior?.createdAt||now.slice(0,10),
  ...span,status:step==='已开条'?'已批准':'待审批',
  handoff:{kin,verifiedAt:old?.verifiedAt??now,...(step!=='待转达'?{relayedAt:old?.relayedAt??now}:{}),...(step==='已开条'?{paperAt:old?.paperAt??now}:{})},
  ...(step==='已开条'?{decidedAt:old?.paperAt??now}:{})}
 if(all.some(b=>overlap(row,b)))throw Error('该生同一时段已有假条。若为班干部代录，请从那条记录进入「家长微信」核对，避免重复登记。')
 return row
}
export function advanceFamily(r:LeaveRequest,now:string,stage:'已转达'|'已开条'){
 if(!r.handoff||r.status!=='待审批'||!checkMoment(now)||now<(r.handoff.relayedAt||r.handoff.verifiedAt))throw Error('记录状态或电脑时间已变化，请重新核对。')
 if(stage==='已转达'&&stageOf(r)==='待转达')return {...r,handoff:{...r.handoff,relayedAt:now}}
 if(stage==='已开条'&&stageOf(r)==='已转达')return {...r,handoff:{...r.handoff,paperAt:now},status:'已批准' as const,decidedAt:now}
 throw Error('请按实际进度办理，必须先转达，再确认纸质条。')
}

// Only allow unreturned, guardian-verified outings. The summary is never a pass.
export type ListType='待转达'|'等开条'|'待返校'
export function listFor(rows:LeaveRequest[],kind:ListType,day:string){
 return rows.filter(r=>r.handoff&&r.expectedAt&&r.departAt&&!r.returnedAt&&
  (kind==='待返校'?r.status==='已批准'&&r.expectedAt.slice(0,10)===day:
    r.start===day&&r.status==='待审批'&&stageOf(r)===(kind==='等开条'?'已转达':'待转达')))
   .sort((a,b)=>(kind==='待返校'?a.expectedAt!:a.departAt!).localeCompare(kind==='待返校'?b.expectedAt!:b.departAt!))
}
export function dutySummary(kind:ListType,day:string,className:string,selected:LeaveRequest[],students:Student[]){
 const subset=listFor(selected,kind,day)
 if(!className.trim()||!subset.length||selected.length!==subset.length||new Set(subset.map(r=>r.id)).size!==subset.length)return ''
 const lines=[]
 for(const row of subset){
  const person=students.find(s=>s.id===row.studentId&&s.status==='在读')
  if(!person||!person.name.trim()||students.filter(s=>s.status==='在读'&&s.name.trim()===person.name.trim()).length!==1)return ''
  const show=(time:string)=>time.slice(0,10)===day?time.slice(11):labelMoment(time)
  lines.push((lines.length+1)+'．'+clean(person.name)+'　'+show(row.departAt!)+' 离校，'+show(row.expectedAt!)+' 前返校')
 }
 const note=kind==='待转达'?'监护人已分别联系班主任，申请已核实。请对照逐条转达的申请按校规办理纸质假条。':kind==='等开条'?'以上已转达，请核对纸质条的实际办理情况。':'请按时核实返校情况，未确认的请及时反馈。'
 return ['【'+clean(className)+' · 外出核对】'+day,'共 '+lines.length+' 条 · '+(kind==='待转达'?'请核对申请':kind),...lines,note,'本清单不作放行凭证，请勿转发到群里。'].join('\n')
}
