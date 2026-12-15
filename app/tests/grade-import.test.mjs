import { test } from 'node:test'
import assert from 'node:assert/strict'
import { detectLayout, planImport, planWorkbook, mergeGrades } from '../src/lib/gradeImport.ts'

const exam = '第 1 次月考'
const students = [
  { id: 'a', studentNo: '001', name: '同学甲' },
  { id: 'b', studentNo: 'S002', name: '同学乙' },
  { id: 'c', studentNo: 'S003', name: '同学乙' },
]
const original = [
  { id: 'r1', studentId: 'a', subject: '数学', exam, score: 0 },
  { id: 'r2', studentId: 'b', subject: '语文', exam, score: 78 },
  { id: 'r3', studentId: 'b', subject: '数学', exam: '第 2 次月考', score: 62 },
]
const preview = (rows, grades = original, roster = students, layout = detectLayout(rows)) =>
  planImport(rows, layout, roster, grades, exam)
const change = p => p.changes.map(({ studentId, subject, score, old }) => [studentId, subject, score, old])
const id = () => { let n = 0; return () => 'new' + (++n) }

test('识别带标题和空行的横表，排除名册字段和汇总列，兼容技能科目', () => {
  const rows = [
    ['第一次考试成绩汇总'], [], ['姓名'], [],
    ['序号', '学生编号', '学生姓名', '语文成绩', '数学（100分）', '综合实践(选修)', '美术实训', '总分', '总成绩', '均分', '数学排名', '名次', '家长电话', '宿舍', '班级', '备注', '及格科目数'],
    ['1', 'Ｓ００２', '同 学 乙', '88.5', '75.5', '0', '99', '263', '263', '66', '1', '1', '12345678', '311', '1', '', '12'],
    ['', '', '班级平均分', '89', '85'], [],
  ]
  const layout = detectLayout(rows)
  assert.equal(layout.header, 4)
  assert.equal(layout.no, 1)
  assert.equal(layout.name, 2)
  assert.deepEqual(layout.subjects.filter(c => c.enabled).map(c => c.col), [3, 4, 5, 6])
  const p = preview(rows)
  assert.equal(p.error, '')
  assert.deepEqual(p.issues, [])
  assert.equal(p.matched, 1)
  assert.deepEqual(change(p), [['b', '语文', 88.5, 78], ['b', '数学', 75.5, null], ['b', '综合实践(选修)', 0, null], ['b', '美术实训', 99, null]])
  assert.deepEqual([p.changes[0].row, p.changes[0].col], [5, 3])
})

test('同名、未知学号及姓名不符分别提示，有编号时不退回姓名匹配', () => {
  const p = preview([
    ['学 号', '姓 名', '历史'],
    ['', '同学乙', '60'],
    ['999', '同学甲', '61'],
    ['S003', '同学甲', '62'],
    ['s002', '同学乙', '63'],
    ['', '同学甲', '64'],
    ['', '', '66'],
  ])
  assert.deepEqual(p.issues.map(i => [i.row, i.col]), [[1, 1], [2, 0], [3, 1], [6, 1]])
  assert.deepEqual(change(p), [['b', '历史', 63, null], ['a', '历史', 64, null]])
})

test('数值型学号丢失前导零后只匹配唯一候选，文本学号优先精确匹配', () => {
  const rows = [['学号', '数学'], ['1', '90']]
  assert.deepEqual(change(preview(rows)), [['a', '数学', 90, 0]])
  const similar = [...students, { id: 'd', studentNo: '01', name: '同学丙' }]
  assert.equal(preview(rows, original, similar).changes.length, 0)
  assert.deepEqual(change(preview([rows[0], ["'001", '90']], original, similar)), [['a', '数学', 90, 0]])
  assert.equal(preview([rows[0], ['001', '90']], original, [...students, students[0]]).issues.length, 1)
})

test('长表按学生和科目处理，接受全角数字、百分比、零分和小数', () => {
  const rows = [
    ['月考'], ['学号', '姓名', '课程名称', '分数', '班级'],
    ['1', '同学甲', '语文', '８９．５', 'A'],
    ['001', '同学甲', '数学', '0', 'A'],
    ['S003', '同学乙', '英语', '90%', 'A'],
    ['S003', '同学乙', '英语口语', '100 分', 'A'],
    ['001', '同学甲', '', '90', 'A'],
  ]
  const layout = detectLayout(rows)
  assert.deepEqual([layout.header, layout.longSubject, layout.longScore], [1, 2, 3])
  const p = preview(rows)
  assert.equal(p.matched, 2)
  assert.equal(p.unchanged, 1)
  assert.deepEqual(change(p), [['a', '语文', 89.5, null], ['c', '英语', 90, null], ['c', '英语口语', 100, null]])
  assert.deepEqual(p.issues.map(i => [i.row, i.col]), [[6, 2]])
})

test('空白、缺考和公式错误不修改旧成绩，零分作为有效成绩', () => {
  const p = preview([
    ['姓名', '数学', '语文', '实训', '体育', '英语', '物理', '化学', '历史', '地理', '政治'],
    ['同学甲', '', '缺考', '—', '0', '#公式无结果', '101', '-1', '不详', '0xff', '85abc'],
  ])
  assert.equal(p.blanks, 2)
  assert.equal(p.absent, 1)
  assert.deepEqual(change(p), [['a', '体育', 0, null]])
  assert.deepEqual(p.issues.map(i => i.col), [5, 6, 7, 8, 9, 10])
  const result = mergeGrades(original, exam, p, true, id())
  assert.equal(result.length, 4)
  assert.deepEqual(result.slice(0, 3), original)
})

test('重复分数只保留一次，同学生同科分数冲突整组跳过，其他科目仍可导入', () => {
  const p = preview([
    ['学号', '数学', '语文', '体育'],
    ['1', '70', '81.0', ''],
    ['001', '71', '81', '88'],
    ['001', '70', '', ''],
  ])
  assert.deepEqual(change(p), [['a', '语文', 81, null], ['a', '体育', 88, null]])
  assert.equal(p.issues.filter(i => i.message.includes('冲突')).length, 3)
  assert.equal(p.issues.filter(i => i.message.includes('重复')).length, 1)
  const repeated = preview([['学号', '语文'], ['S002', '70']], [...original, { ...original[1], id: 'r4' }])
  assert.equal(repeated.issues.length, 1)
  assert.equal(repeated.changes.length, 0)
})

test('预检不改动旧数组，允许仅新增、确认覆盖和同一文件重复导入', () => {
  const snapshot = structuredClone(original)
  const rows = [['学号', '数学', '语文'], ['1', '95', '66'], ['S002', '80', '78']]
  const p = preview(rows)
  const onlyNew = mergeGrades(original, exam, p, false, id())
  const all = mergeGrades(original, exam, p, true, id())
  assert.deepEqual(original, snapshot)
  assert.equal(onlyNew.length, 5)
  assert.equal(onlyNew[0].score, 0)
  assert.equal(all.length, 5)
  assert.equal(all[0].id, 'r1')
  assert.equal(all[0].score, 95)
  assert.equal(all[2], original[2])
  assert.equal(new Set(all.map(g => g.id)).size, 5)
  const again = preview(rows, all)
  assert.equal(again.unchanged, 4)
  assert.equal(mergeGrades(all, exam, again, true, id()), all)
})

test('预览后已有成绩变化时阻止整批写入', () => {
  const p = preview([['学号', '数学', '实训'], ['1', '75', '90']])
  const refreshed = [{ ...original[0], score: 1 }, ...original.slice(1)]
  assert.equal(mergeGrades(refreshed, exam, p, true, () => assert.fail()), refreshed)
})

test('无表头时可手工指定首行数据、学号和自定义列，重叠位置或重名科目会阻断', () => {
  const rows = [['001', '84', '74'], ['S003', '90', '71']]
  const layout = detectLayout(rows)
  assert.equal(layout.header, -1)
  assert.ok(preview(rows).error)
  layout.no = 0
  layout.subjects = [{ col: 1, subject: '实践技能', enabled: true }]
  assert.deepEqual(change(preview(rows, [], students, layout)), [['a', '实践技能', 84, null], ['c', '实践技能', 90, null]])
  layout.subjects.push({ col: 2, subject: '实践技能', enabled: true })
  assert.ok(preview(rows, [], students, layout).error)
  layout.subjects[1] = { col: 0, subject: '实操', enabled: true }
  assert.ok(preview(rows, [], students, layout).error)
  assert.ok(preview([]).error)
})

test('支持指定表头行、英语列名、重复表头以及统计行', () => {
  const rows = [['标题'], ['Student No.', 'Student Name', 'Math'], ['001', '同学甲', '85'], ['Student No.', 'Student Name', 'Math'], ['', 'AVG', '85']]
  const layout = detectLayout(rows, 1)
  const p = preview(rows, [], students, layout)
  assert.deepEqual(p.issues, [])
  assert.deepEqual(change(p), [['a', 'Math', 85, null]])
})

function sheet(name, rows) {
  return { name, rows, layout: detectLayout(rows) }
}

test('多表统一处理同一学生不同科目和相同分数，统计学生时去重', () => {
  const parts = [
    sheet('文化课', [['学号', '数学', '语文'], ['1', '75', '81'], ['S002', '60', '78']]),
    sheet('技能课', [['技能期中'], ['学号', '科目', '成绩'], ['001', '实操', '93'], ['1', '数学', '75'], ['S002', '语文', '78']]),
  ]
  const p = planWorkbook(parts, students, original, exam)
  assert.equal(p.matched, 2)
  assert.equal(p.unchanged, 1)
  assert.equal(p.changes.length, 4)
  assert.deepEqual(p.changes.map(x => x.sheet), ['文化课', '文化课', '文化课', '技能课'])
  assert.deepEqual(p.issues.map(x => [x.sheet, x.row, x.col]), [['技能课', 3, 2], ['技能课', 4, 2]])
  assert.ok(p.issues[0].message.includes('文化课'))
  const merged = mergeGrades(original, exam, p, true, id())
  assert.equal(merged.length, original.length + 3)
  assert.equal(planWorkbook(parts, students, merged, exam).unchanged, 5)
})

test('跨表冲突不会被与原成绩相同的项掩盖，问题保留各表坐标', () => {
  const parts = [
    sheet('总表', [['学号', '语文', '数学'], ['1', '82', '0'], ['S002', '81', '67']]),
    sheet('分表', [['学号', '语文', '数学'], ['1', '缺考', '80'], ['S002', '78', '']]),
  ]
  const p = planWorkbook(parts, students, original, exam)
  assert.equal(p.unchanged, 0)
  assert.equal(p.absent, 1)
  assert.equal(p.blanks, 1)
  assert.deepEqual(p.issues.map(x => [x.sheet, x.row, x.col]), [['总表', 1, 2], ['总表', 2, 1], ['分表', 1, 2], ['分表', 2, 1]])
  assert.deepEqual(change(p), [['a', '语文', 82, null], ['b', '数学', 67, null]])
  const all = mergeGrades(original, exam, p, true, id())
  assert.deepEqual(all.slice(0, original.length), original)
})

test('选中工作表的列未设置时，整批不写入且指出表名', () => {
  const p = planWorkbook([
    sheet('成绩', [['学号', '数学'], ['1', '70']]),
    sheet('无表头', [['S002', '70']]),
  ], students, original, exam)
  assert.ok(p.error.includes('无表头'))
  assert.equal(p.changes.length, 0)
  assert.equal(mergeGrades(original, exam, p, true, id()), original)
  assert.ok(planWorkbook([], students, original, exam).error)
})

test('识别课程分数后缀、百分制满分说明和不应计为科目的列', () => {
  const row = ['*学号', '数学分数', '化学（满分100分）', '语文成绩(100分)', '专业方向', '考场', '学分', '总成绩', '本次考试排名', '各科合计', '准考证号']
  const cols = detectLayout([row]).subjects.filter(c => c.enabled)
  assert.deepEqual(cols.map(c => c.subject), ['数学', '化学', '语文'])
  assert.equal(detectLayout([row]).no, 0)
})

test('学籍号和校内学号分开匹配，双编号不一致时不录入',()=>{
 const roster=[{...students[0],schoolNo:'G-001'},{...students[1],schoolNo:'G-002'}]
 const run=rows=>planImport(rows,detectLayout(rows),roster,[],'期中')
 for(const label of ['学籍号','全国学籍号','国家学籍号','电子学籍号','全国中小学生学籍号','学籍辅号']){
   const bySchool=run([[label,'数学'],['G-001','84']])
   assert.equal(bySchool.changes[0].studentId,'a',label)
   const mismatch=run([[label,'校内学号','数学'],['G-001','S002','84']])
   assert.equal(mismatch.changes.length,0,label)
   assert.equal(mismatch.issues[0].col,1,label)
 }
 const both=run([['学号','学籍号','数学'],['001','G-002','84'],['S002','G-002','96']])
 assert.equal(both.changes.length,1)
 assert.equal(both.changes[0].studentId,'b')
 assert.equal(both.issues[0].col,1)
})
