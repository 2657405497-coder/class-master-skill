import test from 'node:test'
import assert from 'node:assert/strict'
import {listFor,dutySummary,stageOf,checkMoment,leaveBounds,parseFamily,splitMessages,relayText,fromFamily,familyNotice,advanceFamily} from '../src/lib/family.ts'
import {active,expected,until,overlap,late} from '../src/lib/leave.ts'
import {validateExtra,excusedAt,leaveBoard,appendRequest} from '../../skills/class-master/scripts/leave-service.mjs'
const day='2026-12-27',t=h=>day+'T'+h
const roster=[{id:'s1',name:'同学甲',status:'在读',phone:'仅老师可见'},{id:'s2',name:'同学乙',status:'在读'}]
const sample='【外出请假】\n班级：示例班\n学生：同学甲\n监护人：妈妈\n离校：2026-12-27 14:20\n返校：2026-12-27 16:10 前\n不存储原始情况'
const parse=(s=sample,people=roster)=>parseFamily(s,'示例班',people)
const fields={studentId:'s1',kin:'妈妈',depart:t('14:20'),deadline:t('16:10')}
const base=fromFamily(fields,'待转达',true,t('09:30'),'x',[])
const sent=advanceFamily(base,t('09:32'),'已转达')
const paper=advanceFamily(sent,t('09:34'),'已开条')
const check=(v,c,m)=>{if(!v)throw Error(m||String(c))}
const validDay=s=>checkMoment(s+'T00:00')
const validate=row=>validateExtra({leaves:[row]},{check,validDay,isObject:v=>v&&typeof v==='object'&&!Array.isArray(v),isText:v=>typeof v==='string'})
test('外出申请按班级与在读生匹配，支持分条核对，原文不落库',()=>{
 const a=parse();assert.deepEqual(a.fields,fields);assert.equal(a.ask,'')
 const pieces=splitMessages('微信前缀\n'+sample+'\n'+sample.replace('同学甲','同学乙'))
 assert.equal(pieces.length,2);assert.equal(parse(pieces[1]).fields.studentId,'s2')
 assert.deepEqual(parse(sample.replaceAll('\n','，')).fields,fields)
 assert.deepEqual(parse(sample.replaceAll('2026-12-27','2026年12月27日')).fields,fields)
 assert.doesNotMatch(JSON.stringify(a)+JSON.stringify(base),/不存储原始情况|仅老师可见/)
 assert.doesNotMatch(familyNotice('示例班'),/同学甲|同学乙/)
 assert.match(familyNotice('示例班'),/私发班主任/)
})
test('重名、错班、休学、字段冲突、身份不明及缺时分都须人工核对',()=>{
 const same=[...roster,{...roster[0],id:'another'}]
 assert.equal(parse(sample,same).fields.studentId,'')
 assert.equal(parse(sample,[{...roster[0],status:'休学'}]).fields.studentId,'')
 const wrong=parse(sample.replace('示例班','别班'))
 assert.ok(wrong.wrongClass&&!wrong.fields.studentId)
 assert.equal(parse(sample+'\n学生：同学乙').fields.studentId,'')
 assert.equal(parse(sample.replace('妈妈','班长')).fields.kin,'')
 const m=parse(sample.replace('2026-12-27 16:10','下午'))
 assert.equal(m.fields.deadline,'');assert.match(m.ask,/最晚返校/);assert.doesNotMatch(m.ask,/离校|学生姓名|同学甲/)
 assert.equal(parse('今天想出去玩').fields.studentId,'')
})
test('精确到分钟，零时、跨天、整点边界正确，拒绝无效日期和倒序',()=>{
 assert.equal(leaveBounds(t('15:00'),t('15:00')),null)
 assert.equal(leaveBounds(t('16:00'),t('15:00')),null)
 assert.equal(leaveBounds('2026-02-29T10:00',t('16:00')),null)
 assert.equal(leaveBounds(t('22:40'),'2026-12-28T00:00').end,day)
 assert.equal(leaveBounds(t('09:30'),t('12:00')).endSlot,'上午')
 assert.equal(leaveBounds(t('09:30'),t('12:01')).endSlot,'下午')
 assert.equal(leaveBounds(t('19:10'),'2026-12-28T01:30').endSlot,'早读')
 assert.equal(leaveBounds(t('09:30'),t('24:00')),null)
})
test('核实、转达、开条、销假互相独立，前两步不能生效',()=>{
 for(const row of [base,sent,paper])validate(row)
 assert.deepEqual([base,sent,paper].map(stageOf),['待转达','已转达','已开条'])
 assert.deepEqual([base,sent,paper].map(r=>active(r,day,t('15:00'))),[false,false,true])
 assert.equal(late(sent,t('18:00')),false);assert.ok(late(paper,t('16:10')))
 assert.throws(()=>advanceFamily(base,t('09:31'),'已开条'))
 assert.throws(()=>advanceFamily(sent,t('09:30'),'已开条'))
 assert.throws(()=>advanceFamily(paper,t('09:36'),'已开条'))
 assert.throws(()=>fromFamily(fields,'已开条',false,t('09:30'),'id',[]))
 assert.throws(()=>fromFamily({...fields,kin:'学生'},'已转达',true,t('09:30'),'id',[]))
 assert.equal(advanceFamily(sent,t('09:40'),'已开条').returnedAt,undefined)
})
test('外出仅覆盖实际准假时间，前后相邻的申请不会互相覆盖',()=>{
 for(const v of ['14:19','14:20','15:30','16:09','16:10','17:30']){
  const should=v>='14:20'&&v<'16:10'
  assert.equal(active(paper,day,t(v)),should)
  assert.equal(excusedAt(paper,t(v)),should)
 }
 assert.equal(until({...paper,returnedAt:t('15:02')}),t('15:02'))
 assert.equal(until({...paper,returnedAt:t('17:50')}),t('16:10'))
 assert.equal(overlap({...paper,id:'other',...leaveBounds(t('16:10'),t('18:00'))},paper),false)
 assert.equal(overlap({...paper,id:'other',...leaveBounds(t('16:09'),t('18:00'))},paper),true)
 assert.equal(expected({end:day,endSlot:'下午'}),t('18:00'))
})
test('班干部报备可合入同一张申请，越权状态和重复时段会被拒绝',()=>{
 const req={studentId:'s1',start:day,end:day,startSlot:'下午',endSlot:'下午'}
 const add=x=>appendRequest({students:roster,leaves:[]},x,day,check,validDay,v=>!!v)
 assert.throws(()=>add({...req,handoff:paper.handoff}))
 const orig=add(req).leaves[0]
 assert.throws(()=>fromFamily(fields,'已转达',true,t('10:00'),'new',[orig]))
 const one=fromFamily(fields,'已转达',true,t('10:00'),'new',[orig],orig)
 assert.equal(one.id,orig.id);assert.equal(one.source,'班干部');assert.equal(one.status,'待审批')
 assert.throws(()=>fromFamily({...fields,studentId:'s2'},'已转达',true,t('10:00'),'new',[orig],orig))
})
test('补登已开条须核实，修改返校时间须按更新后的申请确认，旧条不能降级',()=>{
 const row=fromFamily(fields,'已开条',true,t('16:20'),'new',[])
 validate(row);assert.equal(row.status,'已批准');assert.ok(row.handoff.paperAt===row.handoff.relayedAt)
 assert.throws(()=>fromFamily(fields,'待转达',true,t('16:30'),'new',[row],row))
 const updated=fromFamily({...fields,deadline:t('17:50')},'已开条',true,t('16:35'),'new',[row],row)
 validate(updated);assert.equal(updated.handoff.verifiedAt,t('16:35'));assert.equal(updated.id,row.id)
 assert.throws(()=>fromFamily(fields,'已开条',true,t('16:30'),'new',[],{...row,returnedAt:t('16:00')}))
})
test('服务端拒绝缺失转达、假造进度、越序开条、时段矛盾和携带微信原文的交接字段',()=>{
 for(const r of [{...paper,handoff:base.handoff},{...paper,departAt:undefined},{...paper,expectedAt:t('11:00')},{...paper,endSlot:'上午'},{...paper,status:'待审批'},
 {...paper,handoff:{...paper.handoff,raw:'隐私'}},{...paper,handoff:{...paper.handoff,paperAt:t('09:29')}},{...paper,handoff:{...paper.handoff,kin:'家长'}}])assert.throws(()=>validate(r))
})
test('手机投影与转达文字不带家长身份、聊天内容和联系方式',()=>{
 const board=leaveBoard([paper],()=>true,day)
 assert.equal(board.length,1);assert.doesNotMatch(JSON.stringify(board),/妈妈|纸质|verifiedAt|handoff|14:20|16:10|phone/)
 const msg=relayText('演示班','同学甲',fields.depart,fields.deadline)
 assert.match(msg,/16:10 前/);assert.match(msg,/不作放行凭证/)
 assert.doesNotMatch(msg,/妈妈|不存储原始情况|仅老师可见/)
 assert.equal(relayText('测试','',fields.depart,fields.deadline),'')
})

test('清单只列本次勾选、对应交接进度的外出，不带私人事由，不允许混入错班或重名',()=>{
 const raw={...base,reason:'仅老师可见'}
 const out=dutySummary('待转达',day,'示例班',[raw],roster)
 assert.match(out,/同学甲/);assert.match(out,/16:10/);assert.doesNotMatch(out,/同学乙|仅老师可见|妈妈|电话/)
 assert.equal(dutySummary('待转达',day,'示例班',[sent],roster),'')
 assert.equal(dutySummary('待转达',day,'示例班',[base,base],roster),'')
 assert.equal(dutySummary('待转达',day,'示例班',[base],[...roster,{...roster[0],id:'d'}]),'')
 assert.equal(dutySummary('待转达',day,'示例班',[base],[]),'')
 assert.equal(listFor([sent,base,paper],'等开条',day)[0].id,sent.id)
})
test('交接按离校日期查询，跨天待返校按最晚返校时间排序，不混入已销假条',()=>{
 const future='2026-12-28'
 const a=fromFamily({...fields,deadline:future+'T13:10'},'已开条',true,t('09:30'),'next',[])
 const b=fromFamily({...fields,studentId:'s2',deadline:future+'T08:23'},'已开条',true,t('09:30'),'prior',[])
 assert.deepEqual(listFor([a,b,paper],'待返校',future).map(r=>r.id),['prior','next'])
 assert.deepEqual(listFor([a,b,paper],'待返校',day).map(r=>r.id),['x'])
 assert.equal(listFor([{...b,returnedAt:future+'T08:21'}],'待返校',future).length,0)
 const body=dutySummary('待返校',future,'示例班',[a,b],roster)
 assert.ok(body.indexOf('同学乙')<body.indexOf('同学甲')&&body.includes('2026-12-27 14:20'))
})
