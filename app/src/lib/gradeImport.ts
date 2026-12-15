import type { GradeRecord, Student } from './data'

/** All row and column offsets refer to the original worksheet, starting at zero. */
export type Layout = {
  header: number
  no: number
  name: number
  subjects: { col: number; subject: string; enabled: boolean }[]
  longSubject: number
  longScore: number
}

export type ImportPlan = {
  changes: { sheet?: string; row: number; col: number; studentId: string; subject: string; score: number; old: number | null }[]
  issues: { sheet?: string; row: number; col: number; message: string }[]
  unchanged: number
  blanks: number
  absent: number
  matched: number
  error: string
}

const clean = (v: string | undefined) => String(v ?? '').normalize('NFKC').replace(/[\u200b\uFEFF]/gu, '').trim()
const compact = (v: string | undefined) => clean(v).toUpperCase().replace(/\s+/gu, '')
const schoolNo = (v: string | undefined) => clean(v).toUpperCase().replace(/^'(?=[A-Z0-9])/u, '')
const heading = (v: string | undefined) => compact(v).replace(/^[*]+|[:*]+$/gu, '').replace(/\((?:必填|选填|文本|可选)\)$/u, '')
const registryNoHeader = /^(?:全国|国家|电子)?(?:(?:中小)?学生)?学籍(?:号|编号|号码|辅号)$/u
const classNoHeader = /^(?:班级|校内|学生|学校|班内|个人)?学号$/u
const otherNoHeader = /^(?:学生(?:编号|ID|代码|考号)|考号|准考证(?:号|号码)|考生(?:号|编号|考号|学号)|STUDENT_?(?:ID|NO[.]?|NUMBER)|ID)$/u
const isNoHeader = (h: string) => classNoHeader.test(h) || registryNoHeader.test(h) || otherNoHeader.test(h)
const nameHeader = /^(?:(?:学生|考生|学员|同学)?姓名|名字|学生名字|学生|姓名\(学生\)|NAME|STUDENT_?NAME)$/u
const subjectHeader = /^(?:科目|学科|课程|课目|考试科目|考试课程|科目名称|课程名称|学科名称|科目名|课程名|SUBJECT|COURSE)$/u
const scoreHeader = /^(?:成绩|分数|得分|分值|考试成绩|学生成绩|单科成绩|科目成绩|卷面成绩|考试分数|百分制成绩|SCORE|MARKS?|GRADE)(?:\((?:分|百分制|100分?)\))?$/u
const aggregate = /总(?:分|计|成绩|评|排|名次|和)|合计|小计|平均|均分|均值|最高分|最低分|及格|优秀|名次|名序|排名|排行|排序|位次|名列|班排|级排|校排|年排|等第|等级|人数|缺考|参考率|标准差|得分率|分差|满分|积分|^RANK|^TOTAL|^SUM$|^AVG|^AVERAGE/u
const metadata = /序号|编号|考号|准考证|条形码|学籍辅号|座次|考生号|座号|座位|考场|学籍|证件|身份证|证号|班级|班主任|行政班|班号|学校|院系|年级|性别|民族|年龄|出生|生日|籍贯|户籍|家庭|电话|手机|联系方式|地址|家长|监护人|宿舍|职务|备注|说明|评语|学年|学期|日期|时间|考试名称|考试批次|学分|学时|课程代码|教师|姓名|学号|状态|^姓名拼音$|^小组$|^班序$|^校序$|^班别$|^班型$|^专业$|^专业方向$|^专业名称$|^学校名称$|^校区$|^班$|^座次$|^考生类型$|^住校$|^走读$|^学制$|^班名$|^科类$|^考试$|^批次$|^考次$|^考期$|^组别$|^分组$|^NO\.?$|^STUDENT$|^CLASS$|^ROW$|^INDEX$|^SERIAL$|^SECTION$|^GENDER$|^PHONE$|^REMARKS?$/u
const summary = /^(?:(?:全|本)?(?:班|班级|年级|全校|校|全体))?(?:合计|总计|小计|汇总|平均(?:成绩|分|值)?|均分|最高分|最低分|优秀率|及格率|及格人数|实考人数|参考人数|缺考人数|标准差|TOTAL|AVERAGE|AVG)[:：]?$/u

function subjectLabel(text: string | undefined) {
  const label = clean(text).replace(/\((?:满分[: ]*)?(?:100分?|百分制|分)\)$/u, '').trim()
  if (aggregate.test(heading(label)) || scoreHeader.test(heading(label))) return label
  return label.replace(/(?:成绩|分数|得分)$/u, '').replace(/[\s_-]+$/u, '')
}

function useful(label: string) {
  const h = heading(label)
  return !!h && !/^[=#@+-]/u.test(h) && !/^[\d.\-+]+$/u.test(h) &&
    !aggregate.test(h) && !metadata.test(h) && !isNoHeader(h) && !nameHeader.test(h) &&
    !subjectHeader.test(h) && !scoreHeader.test(h)
}

/** A second identity column (for example 考号 after 学号) should never be auto-imported as a score. */
function identities(cells: string[]) {
  let no = -1, name = -1, subject = -1, score = -1
  cells.forEach((cell, i) => {
    const h = heading(cell)
    if (isNoHeader(h) && (no < 0 || h === '学号')) no = i
    if (nameHeader.test(h) && (name < 0 || h === '姓名')) name = i
    if (subjectHeader.test(h) && subject < 0) subject = i
    if (scoreHeader.test(h) && score < 0) score = i
  })
  const long = subject >= 0 && score >= 0
  return { no, name, longSubject: long ? subject : -1, longScore: long ? score : -1 }
}

export function detectLayout(rows: string[][], header?: number): Layout {
  let width = 0, best = 0, index = header ?? -1
  rows.forEach((row, i) => {
    width = Math.max(width, row.length)
    if (header !== undefined || best === 5) return
    const { no, name, longSubject } = identities(row)
    if (no < 0 && name < 0) return
    const weight = Number(no >= 0) + Number(name >= 0) + (longSubject >= 0 ? 3 : row.some(useful) ? 2 : 0)
    if (weight > best) { index = i; best = weight }
  })
  const head = rows[index] ?? []
  const identity = identities(head)
  const subjects: Layout['subjects'] = []
  for (let col = 0; col < width; col++) {
    if (col === identity.no || col === identity.name) continue
    const original = head[col] ?? ''
    const subject = subjectLabel(original)
    subjects.push({ col, subject, enabled: identity.longSubject < 0 && useful(subject) && !subjectHeader.test(heading(original)) })
  }
  return { ...identity, header: index, subjects }
}

type Index<T> = Map<string, T[]>

function add<T>(index: Index<T>, key: string, entry: T) {
  if (!key) return
  const list = index.get(key)
  if (list) list.push(entry)
  else index.set(key, [entry])
}

const pair = (id: string, subject: string) => JSON.stringify([id, compact(subject)])
const unpad = (no: string) => no.replace(/^0+(?=\d)/u, '')

function roster(students: Student[], bySchoolNo = false) {
  const numbers: Index<Student> = new Map()
  const numeric: Index<Student> = new Map()
  const names: Index<Student> = new Map()
  for (const s of students) {
    const no = schoolNo(bySchoolNo ? s.schoolNo : s.studentNo)
    add(numbers, no, s)
    if (/^\d+$/u.test(no)) add(numeric, unpad(no), s)
    add(names, compact(s.name), s)
  }
  return { numbers, numeric, names }
}

function match(index: ReturnType<typeof roster>, no: string, name: string, layout: Layout) {
  if (!no) {
    const same = index.names.get(name) ?? []
    if (same.length === 1) return { student: same[0] }
    const message = !name ? '缺少学号或姓名' : same.length ? '名册中有同名学生，请补充学号' : '名册中未找到该姓名'
    return { col: layout.name >= 0 ? layout.name : layout.no, message }
  }
  const exact = index.numbers.get(no) ?? []
  // Excel can discard leading zeroes in a numeric cell. Recover only an unambiguous number.
  const numeric = /^(?:0|[1-9]\d*)$/u.test(no) ? index.numeric.get(no) ?? [] : []
  const candidates = exact.length ? exact : numeric
  if (!candidates.length) return { col: layout.no, message: '名册中未找到该学号，请核对' }
  if (candidates.length > 1 || (numeric.length > 1 && !name)) {
    return { col: layout.no, message: '学号对应多名学生，请检查重复学号或前导零' }
  }
  const student = candidates[0]
  if (name && compact(student.name) !== name) return { col: layout.name, message: '学号与姓名不一致，请核对' }
  return { student }
}

function parseScore(input: string | undefined) {
  const text = clean(input).replace(/^'(?=\d)/u, '')
  if (!text || /^(?:[-—–―/]+|未录入|暂无)$/u.test(text)) return 'blank'
  if (/^(?:缺考|缺|未考|缓考|免考|免试|缺席|未参加|未参考|请假|病假|事假|旷考|ABS|ABSENT)$/iu.test(text)) return 'absent'
  if (!/^(?:\d+(?:\.\d+)?|\.\d+)\s*(?:分|%)?$/u.test(text)) return 'error'
  const score = Number(text.replace(/[%分]$/u, ''))
  return score >= 0 && score <= 100 ? score : 'error'
}

// The standalone report has no existing roster, but uses the same cell and header rules.
export const scoreCells = {
  clean, compact, schoolNo, subjectLabel, useful, parseScore,
  isSummary: (s: string) => summary.test(compact(s)),
  isNo: (s: string) => isNoHeader(heading(s)),
  isName: (s: string) => nameHeader.test(heading(s)),
  isSubject: (s: string) => subjectHeader.test(heading(s)),
  isScore: (s: string) => scoreHeader.test(heading(s)),
}

function checkLayout(rows: string[][], layout: Layout, selected: Layout['subjects'], exam: string) {
  const { header, no, name, longScore, longSubject } = layout
  if (!exam.trim()) return '请选择或填写考试名称。'
  if (!rows.length) return '工作表为空，请选择其他工作表。'
  if (!Number.isInteger(header) || header < -1 || header >= rows.length) return '请核对表头行。'
  if (no < 0 && name < 0) return '请指定学号列或姓名列。'
  const long = longSubject >= 0 || longScore >= 0
  if (long && (longSubject < 0 || longScore < 0)) return '请同时指定科目列和分数列。'
  if (!long && !selected.length) return '请选择要导入的科目列。'
  const cols = [no, name].filter(i => i >= 0).concat(long ? [longSubject, longScore] : selected.map(s => s.col))
  if (new Set(cols).size !== cols.length) return '学号、姓名和各科成绩需要指定不同的列。'
  const width = rows.reduce((w, r) => Math.max(w, r.length), 0)
  if (cols.some(i => !Number.isInteger(i) || i < 0 || i >= width)) return '存在无效列，请核对列设置。'
  if (!long) {
    const names = selected.map(c => compact(c.subject))
    if (names.some(s => !s || /^[=#@+-]/u.test(s))) return '请为勾选的每一列填写有效的科目名称。'
    if (new Set(names).size !== names.length) return '勾选的科目名称重复，请修改名称或取消多余的列。'
  }
  return ''
}

type Sheet = { name: string; rows: string[][]; layout: Layout }

export function planImport(rows: string[][], layout: Layout, students: Student[], grades: GradeRecord[], exam: string): ImportPlan {
  return planWorkbook([{ name: '', rows, layout }], students, grades, exam)
}

/** Gather every chosen sheet first, including scores that already equal the saved value.
 * Comparing existing grades before this step would hide contradictory rows across sheets. */
export function planWorkbook(sheets: Sheet[], students: Student[], grades: GradeRecord[], exam: string): ImportPlan {
  const plan: ImportPlan = { changes: [], issues: [], unchanged: 0, blanks: 0, absent: 0, matched: 0, error: '' }
  if (!sheets.length) return { ...plan, error: '请选择要导入的工作表。' }
  const prepared = sheets.map(s => ({ ...s, selected: s.layout.subjects.filter(c => c.enabled) }))
  for (const { name, rows, layout, selected } of prepared) {
    const error = checkLayout(rows, layout, selected, exam)
    if (error) return { ...plan, error: name ? '“' + name + '”' + error : error }
  }
  const regularIndex = roster(students)
  const schoolIndex = roster(students,true)
  const matched = new Set<string>()
  const incoming: Index<Omit<ImportPlan['changes'][number], 'old'>> = new Map()
  const existing: Index<GradeRecord> = new Map()
  const labels = new Map<string, string>()
  for (const g of grades) {
    if (g.exam !== exam) continue
    add(existing, pair(g.studentId, g.subject), g)
    labels.set(compact(g.subject), g.subject)
  }
  for (const { name: sheet, rows, layout, selected } of prepared) {
    const source = sheet ? { sheet } : {}
    const { header, no, name, longSubject, longScore } = layout
    const head=rows[header]??[]
    const useRegistry=no>=0&&registryNoHeader.test(heading(head[no]))
    const rosterIndex=useRegistry?schoolIndex:regularIndex
    const otherId=no<0?-1:head.findIndex((label,i)=>i!==no&&(useRegistry?classNoHeader.test(heading(label)):registryNoHeader.test(heading(label))))
    for (let row = header + 1; row < rows.length; row++) {
      const cells = rows[row]
      if (!cells || !cells.some(v => clean(v))) continue
      let number = schoolNo(cells[no])
      const person = compact(cells[name])
      if (summary.test(number) || summary.test(person)) continue
      if ((number || person) && (!number || isNoHeader(heading(number))) && (!person || nameHeader.test(heading(person)))) continue
      if (!number && !person && !(longSubject >= 0 ? clean(cells[longScore]) : selected.some(c => clean(cells[c.col])))) continue
      const second=otherId>=0?schoolNo(cells[otherId]):''
      const fallback=!number&&!!second
      if(fallback)number=second
      const result = match(fallback?(useRegistry?regularIndex:schoolIndex):rosterIndex, number, person, layout)
      if (!result.student) {
        plan.issues.push({ ...source, row, col: fallback?otherId:result.col, message: (fallback?!useRegistry:useRegistry)?result.message.replaceAll('学号','学籍号'):result.message })
        continue
      }
      if(second&&!fallback){
        const recorded=schoolNo(useRegistry?result.student.studentNo:result.student.schoolNo)
        const matches=(useRegistry?regularIndex:schoolIndex).numbers.get(second)??[]
        if((recorded&&recorded!==second)||matches.some(s=>s.id!==result.student.id)){
          plan.issues.push({...source,row,col:otherId,message:'学号与学籍号不一致，请核对'})
          continue
        }
      }
      const studentId = result.student.id
      matched.add(studentId)
      const columns = longSubject >= 0 ? [{ subject: clean(cells[longSubject]), col: longScore }] : selected
      for (const column of columns) {
        const col = column.col
        const parsed = parseScore(cells[col])
        if (parsed === 'blank') { plan.blanks++; continue }
        if (parsed === 'absent') { plan.absent++; continue }
        if (parsed === 'error') {
          const message = clean(cells[col]).startsWith('#') ? '单元格错误或公式无结果，请核对后粘贴为数值' : '成绩应为 0 至 100 的数字'
          plan.issues.push({ ...source, row, col, message })
          continue
        }
        const label = longSubject >= 0 ? subjectLabel(column.subject) : column.subject.trim()
        if (longSubject >= 0 && !useful(label)) {
          plan.issues.push({ ...source, row, col: longSubject, message: '科目为空或看起来是汇总项，请核对' })
          continue
        }
        const subject = labels.get(compact(label)) ?? label
        labels.set(compact(label), subject)
        add(incoming, pair(studentId, subject), { ...source, row, col, studentId, subject, score: parsed })
      }
    }
  }
  plan.matched = matched.size
  for (const [key, records] of incoming) {
    const first = records[0]
    const previous = existing.get(key) ?? []
    if (previous.length > 1 || records.some(r => r.score !== first.score)) {
      const message = previous.length > 1 ? '已有多条相同科目的记录，请先核对原成绩' : '同一学生同一科目的分数冲突，已跳过该科目'
      for (const { row, col, sheet } of records) plan.issues.push({ ...(sheet ? { sheet } : {}), row, col, message })
      continue
    }
    for (let i = 1; i < records.length; i++) {
      const { row, col, sheet } = records[i]
      const where = first.sheet && first.sheet !== sheet ? '“' + first.sheet + '”' : ''
      const message = '与' + where + '第 ' + (first.row + 1) + ' 行重复，仅保留一次'
      plan.issues.push({ ...(sheet ? { sheet } : {}), row, col, message })
    }
    const old = previous[0]?.score ?? null
    if (old === first.score) plan.unchanged++
    else plan.changes.push({ ...first, old })
  }
  const order = new Map(sheets.map((s, i) => [s.name, i]))
  plan.issues.sort((a, b) => (order.get(a.sheet ?? '') ?? 0) - (order.get(b.sheet ?? '') ?? 0) || a.row - b.row || a.col - b.col)
  return plan
}

/** Recheck every targeted old value before applying any edit. A stale plan must be previewed again. */
export function mergeGrades(grades: GradeRecord[], exam: string, plan: ImportPlan, overwrite: boolean, uid: () => string): GradeRecord[] {
  if (plan.error) return grades
  const changes = plan.changes.filter(c => c.old === null || overwrite)
  if (!changes.length) return grades
  const existing: Index<number> = new Map()
  grades.forEach((g, index) => {
    if (g.exam === exam) add(existing, pair(g.studentId, g.subject), index)
  })
  for (const change of changes) {
    const indexes = existing.get(pair(change.studentId, change.subject)) ?? []
    if (indexes.length > 1 || (grades[indexes[0]]?.score ?? null) !== change.old) return grades
  }
  const next = [...grades]
  for (const { studentId, subject, score } of changes) {
    const index = existing.get(pair(studentId, subject))?.[0]
    if (index === undefined) next.push({ id: uid(), exam, studentId, subject, score })
    else next[index] = { ...grades[index], score }
  }
  return next
}
