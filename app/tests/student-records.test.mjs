// Node >=22.18. Synthetic examples only. No local student data or server needed.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { previewRoster, rosterCsv, updateFollowUp, withoutStudents, followId } from '../src/lib/studentRecords.ts'

const sample = {
  id: 's1', name: '测"试,甲', gender: '女', studentNo: '0123', phone: '+861234', parentName: '某,家长',
  parentPhone: '02011111', dorm: '测试301', hometown: 'A\nB', status: '休学', role: '=X', enrollDate: '2026-09-09',
}
const record = { id: 'r1', studentId: 's1', method: '电话', content: '勿公开', followUp: '勿公开', date: '2026-08-08' }

test('名单默认不含电话、家长或籍贯，完整 CSV 可往返并保留前导零', () => {
  const full = rosterCsv([sample], true)
  const minimal = rosterCsv([sample])
  for (const value of ['1234', '家长', 'A\nB', '02011111']) assert(!minimal.includes(value))
  assert(full.includes("'=X"))
  assert(full.includes("'0123"))
  assert.deepEqual({ id: sample.id, ...previewRoster(full, [], '').added[0] }, sample)
  assert.equal(previewRoster(full, [sample], '').errors.length, 1)
  assert.equal(previewRoster(minimal, [], '').added[0].studentNo, '0123')
})

test('粘贴表格识别制表符和中文逗号，拦截重复学号、错列、无效日期和未闭合引号', () => {
  assert.equal(previewRoster('姓名,性别,学号\n甲,女,1\n乙,男,１', [], '').errors.length, 1)
  assert.equal(previewRoster('姓名\t性别\t学号\n甲\t女\t1\n乙\t男\t2', [], '').added.length, 2)
  assert.equal(previewRoster('姓名，性别，学号\n甲，女，1\n乙，男，2', [], '').added.length, 2)
  assert.equal(previewRoster('甲\n乙', [], '').missingGender, 2)
  assert.equal(previewRoster('甲\n乙', [], '男').temp, 2)
  assert.equal(previewRoster('甲\n甲', [], '男').errors.length, 1)
  assert.equal(previewRoster('甲,男,1\n"乙', [], '男').added.length, 0)
  assert.equal(previewRoster('姓名,性别,入学日期\n甲,女,2026-02-31', [], '').errors.length, 1)
  assert.equal(previewRoster('姓名,学号,学号\n甲,01,02', [], '女').errors.length, 1)
})

test('关联待办不带谈话内容，更新日期不会重复创建，取消跟进可以移除', () => {
  const todos = updateFollowUp([], record, '2026-08-14', '学生')
  assert.equal(todos.length, 1)
  assert(!todos[0].title.includes('勿公开'))
  assert.equal(todos[0].id, followId(record))
  const checked = [{ ...todos[0], done: true }]
  assert.equal(updateFollowUp(checked, record, '2026-08-14', '学生')[0].done, true)
  const rescheduled = updateFollowUp(checked, record, '2026-08-15', '学生')
  assert.equal(rescheduled.length, 1)
  assert.equal(rescheduled[0].done, false)
  assert.equal(updateFollowUp(todos, record, '', '学生').length, 0)
})

test('删除学生清理所有关联项，保留其他学生、空座位和无关待办，不修改原对象', () => {
  const snapshot = {
    students: [sample, { id: 's2' }], attendance: [record], leaves: [record], conduct: [record], grades: [record],
    contacts: [record], talks: [record], comments: [record],
    todos: [...updateFollowUp([], record, '2026-08-14', '学生'), { id: 'todo' }],
    seatPlan: { seats: ['s1', 's2'] }, dutyGroups: [{ members: [record, { studentId: 's2' }] }],
    homework: [{ missingIds: ['s1'], lateIds: ['s1', 's2'] }], classInfo: { excusedToday: ['s1', 's2'] },
  }
  const updated = withoutStudents(snapshot, new Set(['s1']))
  assert.equal(updated.students.length, 1)
  assert.equal(updated.todos.length, 1)
  assert.deepEqual(updated.seatPlan.seats, ['', 's2'])
  assert.deepEqual(updated.homework[0], { missingIds: [], lateIds: ['s2'] })
  assert.deepEqual(updated.classInfo.excusedToday, ['s2'])
  assert.equal(updated.dutyGroups[0].members.length, 1)
  for (const key of ['attendance', 'leaves', 'conduct', 'grades', 'contacts', 'talks', 'comments']) assert.equal(updated[key].length, 0)
  assert.equal(snapshot.students.length, 2)
})

test('学籍号只进入完整导出，删除学生后每日值日与宿舍值日保留空岗',()=>{
  const person={...sample,schoolNo:'G-DEMO-01'}
  assert(!rosterCsv([person]).includes(person.schoolNo))
  assert.deepEqual({id:person.id,...previewRoster(rosterCsv([person],true),[],'').added[0]}, person)
  const slot={role:'讲台',studentId:person.id}, date='2026-05-04'
  const data={students:[person],attendance:[],leaves:[],conduct:[],grades:[],contacts:[],talks:[],comments:[],todos:[],homework:[],
    dutyGroups:[{start:date,members:[slot],overrides:{[date]:[slot]}}],dormDuties:[{...slot,dorm:'示例',date}]}
  const cleaned=withoutStudents(data,new Set([person.id]))
  assert.deepEqual(cleaned.dutyGroups[0].members,[{role:'讲台',studentId:''}])
  assert.equal(cleaned.dutyGroups[0].overrides[date][0].studentId,'')
  assert.equal(cleaned.dormDuties[0].studentId,'')
  assert.equal(slot.studentId,person.id)
})

test('完整名单保留来源和学籍扩展字段，日常名单排除私人信息，快速通道拦截全日制证件列',()=>{
 const student={...sample,sourceClass:'示范一班',major:'设计',birthDate:'2010-01-01',duration:'三年',interests:'编程'}
 const full=rosterCsv([student],true)
 assert.deepEqual({id:student.id,...previewRoster(full,[],'').added[0]},student)
 assert.doesNotMatch(rosterCsv([student]),/示范一班|2010-01-01|编程|设计/)
 const p=previewRoster('*姓名,*证件类型,*证件号码,学号\n模拟甲,证件,证件数据,01',[],'男')
 assert.equal(p.added.length,0)
 assert.match(p.errors[0],/导入学籍/)
})
