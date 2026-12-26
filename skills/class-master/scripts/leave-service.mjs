// Local wall-clock times are taken from the teacher computer.
import {randomUUID} from 'node:crypto'
const periods=['早读','上午','下午','晚自习','归寝']
const windows=['00:00','08:00','12:00','18:00','21:00','23:59']
const at=(s,fallback)=>periods.includes(s)?periods.indexOf(s):fallback
const first=r=>r.departAt||r.start+'T'+windows[at(r.startSlot,0)]
const last=r=>r.departAt&&r.expectedAt?r.expectedAt:r.end+'T'+(r.endSlot===undefined||r.endSlot==='归寝'?'24:00':windows[at(r.endSlot,4)+1])
const until=r=>r.returnedAt&&r.returnedAt<last(r)?r.returnedAt:last(r)
const hasConflict=(a,b)=>a.studentId===b.studentId && b.status!=='已驳回' && first(a)<until(b) && first(b)<until(a)
export function clockStamp(now){
  const d=new Date(now)
  return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')+
    'T'+String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0')
}
export function excusedAt(r,stamp){
  return r.status==='已批准'&&first(r)<=stamp&&stamp<until(r)
}
export function leaveBoard(leaves,active,day){
  const future=new Date(Date.parse(day)+30*86400000).toISOString().slice(0,10)
  return leaves.filter(l=>{
    if(!active(l.studentId))return false
    if(l.returnedAt)return l.returnedAt.slice(0,10)===day
    if(l.status==='已驳回')return l.source==='班干部'&&(l.decidedAt||l.createdAt||'').slice(0,10)===day
    return l.end>=day&&l.start<=future
  })
    .map(l=>({studentId:l.studentId,start:l.start,end:l.end,startSlot:l.startSlot||'早读',endSlot:l.endSlot||'归寝',
      status:l.returnedAt?'已销假':l.status}))
}
export function validateExtra(data,{validDay,check,isObject,isText}){
  const validTime=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d$/.test(s)&&validDay(s.slice(0,10))
  const validLabel=s=>isText(s)&&s.length<=200
  for(const r of data.leaves??[]){
    if(r.departAt!==undefined||r.handoff!==undefined){
      const h=r.handoff
      check(validTime(r.departAt)&&validTime(r.expectedAt)&&r.departAt<r.expectedAt&&r.start===r.departAt.slice(0,10)&&
        isObject(h)&&['爸爸','妈妈'].includes(h.kin)&&validTime(h.verifiedAt)&&
        Object.keys(h).every(k=>['kin','verifiedAt','relayedAt','paperAt'].includes(k))&&
        (h.relayedAt===undefined||validTime(h.relayedAt)&&h.relayedAt>=h.verifiedAt)&&
        (h.paperAt===undefined||validTime(h.paperAt)&&!!h.relayedAt&&h.paperAt>=h.relayedAt)&&
        (r.status==='已批准'?!!h.paperAt&&h.paperAt===r.decidedAt:h.paperAt===undefined),422,'外出请假须核实监护人申请，转达值班老师后再确认纸质条。')
      const stop=new Date(Date.parse(r.expectedAt+'Z')-60000).toISOString().slice(0,16)
      const slot=t=>periods[['08:00','12:00','18:00','21:00','24:00'].findIndex(v=>t.slice(11)<v)]
      check(r.end===stop.slice(0,10)&&slot(stop)===r.endSlot&&slot(r.departAt)===r.startSlot,422,'外出时段与具体时间不一致。')
    }
    if(r.guardianCheckedAt!==undefined)check(validTime(r.guardianCheckedAt),422,'家长核实时间无效。')
    check(validDay(r.start)&&validDay(r.end)&&r.start<=r.end&&first(r)<last(r)&&
      ['事假','病假','公假'].includes(r.type)&&['已批准','已驳回','待审批'].includes(r.status)&&
      [r.startSlot,r.endSlot].every(x=>x===undefined||periods.includes(x))&&
      (r.decidedAt===undefined||validTime(r.decidedAt))&&(r.createdAt===undefined||isText(r.createdAt))&&
      (r.expectedAt===undefined||validTime(r.expectedAt)&&r.expectedAt>=first(r))&&
      (r.returnedAt===undefined||r.status==='已批准'&&validTime(r.returnedAt)&&r.returnedAt>=first(r)),422,'请假日期、时段或返校时间不正确。')
  }
  for(const r of data.dormChecks??[])check((r.dueDate===undefined||validDay(r.dueDate))&&
    (r.checkedAt===undefined||validDay(r.checkedAt))&&(r.resolution===undefined||isText(r.resolution)),422,'宿舍复查记录无效。')
  if(data.care!==undefined){
    const value=data.care
    check(isObject(value)&&Number.isInteger(value.days)&&value.days>=7&&value.days<=180&&typeof value.enabled==='boolean'&&
      isObject(value.pauses)&&Object.values(value.pauses).every(validDay),422,'关怀提醒设置无效。')
  }
  const validRows=rows=>Array.isArray(rows)&&rows.length>0&&rows.every(cells=>
    Array.isArray(cells)&&cells.length<=500&&cells.every(isText))
  const validForm=(d,value)=>isObject(value)&&Number.isFinite(value.year)&&['一','二'].includes(value.term)&&
    (/^generic-(?:[1-9]|[12][0-9]|3[0-7])$/.test(d.form)?
      isText(value.teacher)&&isText(value.classroom)&&validRows(value.rows):
      /^school-(?:[1-9]|[12][0-9]|3[0-7])$/.test(d.form)&&Array.isArray(value.sheets)&&value.sheets.length>0&&value.sheets.every(validRows))
  if(data.docDrafts!==undefined)check(isObject(data.docDrafts)&&Object.entries(data.docDrafts).every(([key,d])=>
    /^[a-zA-Z0-9_-]{1,100}$/.test(key)&&isObject(d)&&validLabel(d.title)&&validTime(d.time)&&validLabel(d.form)&&validForm(d,d.value)
    &&(d.previous===undefined||validForm(d,d.previous))),422,'文书草稿格式异常。')
  for(const r of [...(data.talks??[]),...(data.contacts??[])])check(r.outcome===undefined||isText(r.outcome),422,'回访结果格式异常。')
  for(const row of data.talks??[]){
    if(row.summary!==undefined)check(isText(row.summary),422,'引用摘要格式错误。')
    if(row.reuse!==undefined)check(isObject(row.reuse)&&Object.values(row.reuse).every(v=>typeof v==='boolean')&&
     (row.summary===undefined||isText(row.summary)),422,'谈话引用设置异常。')
  }
}
export function appendRequest(data,body,day,check,validDay,isObject){
  check(isObject(body)&&Object.keys(body).length===5&&['studentId','start','end','startSlot','endSlot'].every(k=>typeof body[k]==='string'),400,'只能提交学生和请假时段。')
  const s=data.students.find(s=>s.id===body.studentId&&s.status==='在读')
  check(s,422,'该学生不在当前班级。')
  check(validDay(body.start)&&validDay(body.end)&&body.start>=day&&body.end>=body.start&&
    (Date.parse(body.end)-Date.parse(day))/86400000<=30&&periods.includes(body.startSlot)&&periods.includes(body.endSlot)&&first(body)<last(body),
    422,'请核对时段，手机仅能提交今天起 30 天内的请假。')
  check(!(data.leaves??[]).some(b=>hasConflict(body,b)),409,'该时段已有请假，请刷新核对。')
  const r={...body,id:randomUUID(),source:'班干部',createdAt:day,type:'事假',reason:'',status:'待审批',
    expectedAt:body.end+'T'+windows[at(body.endSlot,4)+1]}
  return {...data,leaves:[r,...(data.leaves??[])]}
}
