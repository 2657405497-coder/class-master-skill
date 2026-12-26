import {mergeInbox} from '../src/lib/inbox.ts'
import test from 'node:test'
import assert from 'node:assert/strict'
import {active,expected,overlap,late,until,statusText,decodeHandoff,shareCode,slots} from '../src/lib/leave.ts'
import {careFor,outstanding} from '../src/lib/care.ts'
import {studyEvidence,reviewScope} from '../src/lib/study.ts'
import {writeForm,commentNotes,reportLines} from '../src/lib/reuse.ts'
import {unavailable} from '../src/lib/duty.ts'
import {dailyRoll} from '../src/pages/rollCore.ts'
import {excusedAt,leaveBoard} from '../../skills/class-master/scripts/leave-service.mjs'

const date='2026-12-26'
const row={id:'l1',studentId:'s1',status:'已批准',type:'事假',start:date,end:date,startSlot:'早读',endSlot:'上午',expectedAt:date+'T12:00'}
const person={name:'甲',id:'s1',status:'在读'}
const sample={students:[person],attendance:[],leaves:[row],talks:[],contacts:[],conduct:[],grades:[],classInfo:{className:'示例',teacher:''}}

test('时段边界与手机端计算一致，半天假在中午交接，晚自习与归寝分开',()=>{
 for(let i=0;i<slots.length;i++){
  const req={...row,startSlot:slots[i],endSlot:slots[i]}
  const time=['00:00','08:00','12:00','18:00','21:00','24:00']
  for(const point of ['00:00','07:59','08:00','11:59','12:00','17:59','18:00','20:59','21:00','23:59']){
   const now=date+'T'+point
   assert.equal(active(req,date,now),point>=time[i]&&point<time[i+1])
   assert.equal(active(req,date,now),excusedAt(req,now))
  }
 }
 assert.equal(expected(row),date+'T12:00')
 assert.equal(late(row,date+'T11:59'),false)
 assert.equal(late(row,date+'T12:00'),true)
 assert.equal(active({...row,status:'待审批'},date,date+'T09:00'),false)
 assert.equal(statusText({...row,expectedAt:undefined},'2026-12-27T06:00'),'历史已批')
})
test('销假保留历史，点名与值日联动，不能把未审批的请假视为已批准',()=>{
 const early={...row,returnedAt:date+'T09:35'}
 assert.equal(until(early),early.returnedAt)
 assert.equal(active(early,date,date+'T09:34'),true)
 assert.equal(active(early,date,early.returnedAt),false)
 assert.equal(late(early,date+'T12:00'),false)
 assert.equal(dailyRoll(sample,date,false,date+'T09:30').available.length,0)
 assert.equal(unavailable(sample,date).get('s1'),'请假')
 const after={...sample,leaves:[early]}
 assert.equal(dailyRoll(after,date,false,date+'T09:40').available.length,1)
 assert.equal(unavailable(after,date).size,0)
 assert.equal(unavailable({...sample,leaves:[{...row,status:'待审批'}]},date).size,0)
 assert.equal(active({...row,end:'2026-12-28',returnedAt:'2026-12-27T08:00'},date,'2026-12-29T09:00'),true)
})
test('允许相邻半天，拒绝同一学生重叠，已驳回可重报',()=>{
 const other={...row,id:'l2'}
 assert.equal(overlap(row,other),true)
 assert.equal(overlap(row,{...other,status:'已驳回'}),false)
 assert.equal(overlap(row,{...other,studentId:'s2'}),false)
 assert.equal(overlap(row,{...other,startSlot:'下午',endSlot:'下午'}),false)
 assert.equal(overlap(row,{...other,startSlot:'上午',endSlot:'下午'}),true)
})
test('代号交接逐字符检查，拒绝无效日期、额外信息和时间倒置',()=>{
 const code=shareCode('s1')
 const line=['请假单',code,date,'上午',date,'下午'].join(' ')
 assert.equal(decodeHandoff(line).code,code)
 for(const bad of [line+' 姓名',line.replace(date,'2026-02-29'),line.replace('上午','晚自习'),line.replace(code,'甲'),line.replace(date,'2026-12-27')])assert.equal(decodeHandoff(bad),undefined)
})
test('手机只看允许的时段和状态，不发请假事由与类型',()=>{
 const list=leaveBoard([{...row,type:'病假',reason:'保密'}, {...row,studentId:'s2'}, {...row,start:'2027-03-01',end:'2027-03-01'}],s=>s==='s1',date)
 assert.deepEqual(list,[{studentId:'s1',start:date,end:date,startSlot:'早读',endSlot:'上午',status:'已批准'}])
})
test('关怀按在读名单、上次有效谈话与暂缓截止日提醒，不按学业排名',()=>{
 const data={...sample,students:[person,{...person,id:'s2'},{...person,id:'s3',status:'休学'}],talks:[{studentId:'s1',date:'2026-11-26'},{studentId:'s1',date:'2027-01-01'}]}
 assert.equal(careFor(data,date).waiting.length,2)
 assert.equal(careFor(data,'2026-12-25').waiting.length,1)
 const snoozed={...data,care:{days:30,enabled:true,pauses:{s2:'2027-01-02'}}}
 assert.deepEqual(careFor(snoozed,date).later.map(r=>r.person.id),['s2'])
 assert.equal(careFor(snoozed,'2027-01-02').later.length,0)
 assert.equal(careFor({...data,talks:[...data.talks,{studentId:'s2',date}]},date).waiting.length,1)
})
test('整改未确认跨周保留，复查后移出，空白问题不计入',()=>{
 const issue={id:'old',date:'2026-11-01',issue:'窗台'}
 const data={dormChecks:[issue,{...issue,id:'blank',issue:' '},{...issue,id:'done',checkedAt:date}]}
 assert.deepEqual(outstanding(data),[issue])
})
test('一次记录只引用老师选择的摘要，文书手动修改受保护，重复保存只更新原稿',()=>{
 const raw={id:'r',date,studentId:'s1',content:'私密原文',topic:'计划',mood:'正常',followUp:'下周再访',summary:'主动交流'}
 const inner={...sample,talks:[raw]}
 assert.equal(reportLines(inner,date,date),'')
 assert.deepEqual(commentNotes(inner,'s1'),[])
 const talk={...raw,reuse:{report:true,comment:true,form:true,log:true}}
 const data={...sample,talks:[talk]}
 assert.match(reportLines(data,date,date),/主动交流/)
 assert.doesNotMatch(reportLines(data,date,date),/私密原文|下周再访/)
 assert.equal(commentNotes(data,'s2').length,0)
 assert.equal(commentNotes(data,'s1').length,1)
 const docDrafts=writeForm(data,talk,'first')
 assert.match(JSON.stringify(docDrafts.first.value),/私密原文/)
 const updated=writeForm({...data,docDrafts},{...talk,content:'第二稿'},'next')
 assert.deepEqual(Object.keys(updated),['first'])
 assert.deepEqual(updated.first.previous,docDrafts.first.value)
 updated.first.edited=true
 assert.equal(writeForm({...data,docDrafts:updated},talk,'new'),updated)
 assert.notDeepEqual(writeForm({...data,docDrafts:updated},talk,'new',true),updated)
})
test('复盘指定同名包含期末的一场，日期范围独立，成长指导分场展示实际技能',()=>{
 const first={studentId:'s1',exam:'上学期期末',subject:'语文',score:25}
 const next={...first,exam:'本学期期末',subject:'实操',score:90}
 const data={...sample,grades:[first,next,{...next,studentId:'s2'}],attendance:[{date},{date:'2026-09-01'}]}
 const selected=reviewScope(data,next.exam,'2026-12-01','2026-12-31')
 assert.equal(selected.attendance.length,1)
 assert.equal(selected.grades.length,2)
 assert.equal(selected.grades.some(g=>g.exam===first.exam),false)
 assert.equal(reviewScope(data,'','','').grades.length,0)
 assert.equal(studyEvidence(data.grades,'s1').length,2)
 assert.match(studyEvidence(data.grades,'s1')[1],/实操 90/)
})

test('老师写草稿时收到班干部申请，只合并独立的待审申请，其余改动仍须核对',()=>{
 const saved={...sample,leaves:[]}
 const local={...saved,docDrafts:{draft:{title:'教师编辑中'}}}
 const remote={...saved,leaves:[{...row,source:'班干部',status:'待审批'}]}
 const merged=mergeInbox(saved,local,remote)
 assert.equal(merged.docDrafts.draft.title,'教师编辑中')
 assert.deepEqual(merged.leaves,remote.leaves)
 assert.equal(mergeInbox(saved,{...local,leaves:[row]},remote),null)
 assert.equal(mergeInbox(saved,structuredClone(local),remote),null)
 assert.equal(mergeInbox(saved,local,{...remote,attendance:[{status:'出勤'}]}),null)
 assert.equal(mergeInbox(saved,local,{...remote,leaves:[row]}),null)
})

test('关怀名单每周轮换，五人以内，不受成绩顺序影响，已谈或暂缓的跳过',()=>{
 const d={...sample,students:Array.from({length:10},(_,i)=>({...person,id:String(i)}))}
 const chosen=day=>careFor(d,day).weekly.map(x=>x.person.id)
 const a=chosen('2026-12-21'),b=chosen('2026-12-28')
 assert.equal(a.length,5)
 assert.deepEqual(a,chosen('2026-12-27'))
 assert.equal(new Set([...a,...b]).size,10)
 d.talks=[{date:'2026-12-22',studentId:a[0]}]
 d.care={enabled:true,days:30,pauses:{[a[1]]:'2027-01-02'}}
 assert.equal(chosen('2026-12-26').filter(id=>a.slice(0,2).includes(id)).length,0)
})
