import test from 'node:test'
import assert from 'node:assert/strict'
import {
  assign, conflicts, dutyForDate, dutyNotice, editDuties, fillDuties,
  issues, makeDuties, monday, revertDay, shiftDay, unavailable, weekDates, workload,
} from '../src/lib/duty.ts'

const first = '2026-12-28'
const tue = '2026-12-29'
const fri = '2027-01-01'
const roles = ['擦黑板','扫地','扫地','拖地','倒垃圾']
const roster = {
  students:'abcdefgh'.split('').map((id,i)=>({id, name:'同学'+id, studentNo:'S'+i, status:i===7?'休学':'在读'})),
  attendance:[], leaves:[],
}
const active = new Set(roster.students.filter(s=>s.status==='在读').map(s=>s.id))
const members = roles.map((role,i)=>({role,studentId:[...active][i]}))
const group = {id:'week1',label:'第1周',start:first,members}
const leave = {studentId:'b',status:'已批准',start:tue,end:fri,reason:'不应分享的原因'}
const away = {...roster,leaves:[leave]}
const ids = rows=>rows.map(m=>m.studentId)
let counter=0
const uid=()=>String(++counter)

test('按本地日期定位新旧排班，跨年、闰日及周日均落在正确周',()=>{
  assert.equal(monday(fri),first)
  assert.equal(monday('2027-01-03'),first)
  assert.equal(shiftDay('2024-02-28',1),'2024-02-29')
  assert.equal(shiftDay('2025-02-29',0),'')
  assert.equal(dutyForDate([{...group,start:undefined}],first),undefined)
  assert.equal(dutyForDate([group],first),members)
  assert.equal(dutyForDate([group],'2027-01-03'),members)
  assert.equal(dutyForDate([group],'2027-01-04'),undefined)
  assert.equal(dutyForDate([group],'2026-12-27'),undefined)
})

test('批准的请假包含首尾日，未批及已驳回均不影响岗位，另查早退、病事假、旷课和学籍',()=>{
  const data={...roster,leaves:[leave,{...leave,studentId:'a',status:'待审批'},{...leave,studentId:'f',status:'已驳回'}],
    attendance:['迟到','出勤','早退','病假','事假','出勤','旷课'].map((status,i)=>({studentId:[...active][i],date:tue,status}))}
  assert.deepEqual([...unavailable(data,first).keys()],['h'])
  assert.deepEqual([...unavailable(data,tue).keys()].sort(),['b','c','d','e','g','h'])
  assert.equal(unavailable(data,fri).get('b'),'请假')
  assert.equal(unavailable(data,shiftDay(fri,1)).has('b'),false)
  assert.deepEqual(issues(members,active,conflicts(data,[tue])),['','请假','不在校','请假','请假'])
  assert.equal(issues([{studentId:'h'}],active,conflicts(data,[]))[0],'非在读')
})

test('互换保留岗位，只改当日，不把离班或请假学生换到别处',()=>{
  const available = new Set([...active].filter(id=>id!=='b'))
  const changed = assign(members,0,'c',available)
  assert.deepEqual(ids(changed),['c','b','a','d','e'])
  assert.deepEqual(changed.map(m=>m.role),roles)
  assert.deepEqual(ids(assign(members,1,'a',available)),['','a','c','d','e'])
  assert.equal(assign(members,4,'b',available),members)
  const daily=editDuties(group,tue,changed)
  assert.equal(dutyForDate([daily],tue),changed)
  assert.equal(dutyForDate([daily],fri),members)
  const weekly=editDuties(daily,null,members.slice(0,3))
  assert.equal(dutyForDate([weekly],tue),changed)
  assert.equal(dutyForDate([weekly],fri).length,3)
  const noDuty=editDuties(weekly,tue,[])
  assert.deepEqual(dutyForDate([noDuty],tue),[])
  assert.equal(dutyForDate([revertDay(noDuty,tue)],tue).length,3)
  assert.equal(group.overrides,undefined)
  assert.deepEqual(ids(members),['a','b','c','d','e'])
})

test('排班避开整周不可用学生，按已排天数轮换，人数不足保留空位',()=>{
  const plan=makeDuties(away,first,8,roles,uid)
  assert.equal(plan.length,8)
  assert.equal(plan[1].start,'2027-01-04')
  assert.ok(!ids(plan[0].members).includes('b'))
  assert.ok(ids(plan[1].members).includes('b'))
  for(const g of plan) {
    assert.equal(new Set(ids(g.members)).size,5)
    assert.deepEqual(issues(g.members,active,conflicts(away,weekDates(g.start))),['','','','',''])
  }
  const counts=[...workload(plan).values()]
  assert.ok(Math.max(...counts)-Math.min(...counts)<=7)
  const few=makeDuties({...away,students:roster.students.slice(0,2)},first,1,roles,uid)
  assert.deepEqual(ids(few[0].members),['a','','','',''])
})

test('补位只替换不可用、重复或空岗位，优先较少值日者；无候选时保留原缺勤提示',()=>{
  const blocked=unavailable(away,tue)
  const prior={...group, members:[{role:'拖地',studentId:'f'}]}
  const filled=fillDuties(members,active,blocked,[prior,group])
  assert.deepEqual(ids(filled),['a','g','c','d','e'])
  const short=fillDuties(members,new Set(['a','b','c','d','e']),blocked,[group])
  assert.deepEqual(short,members)
  const broken=[members[0],members[0],{role:'开窗',studentId:''},{role:'关灯',studentId:'离班'}]
  const fixed=fillDuties(broken,active,blocked,[group])
  assert.equal(new Set(ids(fixed)).size,4)
  assert.deepEqual(issues(fixed,active,blocked),['','','',''])
})

test('复制名单包含当日替班，无请假事由、学号和缺勤状态',()=>{
  const edited=editDuties(group,tue,assign(members,1,'g',active))
  const text=dutyNotice(away,edited)
  assert.match(text,/同学g/)
  assert.match(text,/待安排/)
  assert.doesNotMatch(text,/请假|不应分享|S\d|非在读/)
  const daily=dutyNotice(away,edited,tue)
  assert.match(daily,/同学g/)
  assert.doesNotMatch(daily,/同学b|待安排/)
  assert.match(dutyNotice(away,edited,first),/同学b/)
})
