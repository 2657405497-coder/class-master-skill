import type { AppData, ContactRecord, Student, TalkRecord, TodoItem } from './data'

export const STATUSES = ['在读', '顶岗实习', '休学'] as const
export const normalizedNo = (value: string) => String(value ?? '').trim().normalize('NFKC').toUpperCase()
export const maskedPhone = (value: string) => !value ? '未登记' : value.length >= 7 ? '•••• ' + value.slice(-4) : '••••'
export const followId = (record: ContactRecord | TalkRecord) =>
  ('method' in record ? 'follow-contacts-' : 'follow-talks-') + record.id

export function updateFollowUp(todos: TodoItem[], record: ContactRecord | TalkRecord, due: string, studentName: string) {
  const id = followId(record)
  if (!due) return todos.filter(t => t.id !== id)
  const existing = todos.find(t => t.id === id)
  // Keep private conversation content out of dashboard and other surfaces.
  const title = ('method' in record ? '家校回访 · ' : '谈话跟进 · ') + studentName
  const task: TodoItem = {
    id, title, date: due, priority: existing?.priority ?? '中',
    done: Boolean(existing?.done && existing.date === due),
  }
  return existing ? todos.map(t => t.id === id ? task : t) : [task, ...todos]
}

export function withoutStudents(data: AppData, ids: Set<string>): AppData {
  const keep = (item: { studentId: string }) => !ids.has(item.studentId)
  const reminders = new Set([...data.contacts, ...data.talks].filter(x => !keep(x)).map(followId))
  return {
    ...data,
    ...(data.classInfo?.excusedToday && {
      classInfo: { ...data.classInfo, excusedToday: data.classInfo.excusedToday.filter(id => !ids.has(id)) },
    }),
    students: data.students.filter(s => !ids.has(s.id)),
    attendance: data.attendance.filter(keep),
    leaves: data.leaves.filter(keep),
    conduct: data.conduct.filter(keep),
    grades: data.grades.filter(keep),
    contacts: data.contacts.filter(keep),
    talks: data.talks.filter(keep),
    comments: data.comments.filter(keep),
    ...(data.docDrafts?{docDrafts:Object.fromEntries(Object.entries(data.docDrafts).filter(([,d])=>!d.studentId||!ids.has(d.studentId)))}:{}),
    ...(data.care?{care:{...data.care,pauses:Object.fromEntries(Object.entries(data.care.pauses).filter(([id])=>!ids.has(id)))}}:{}),
    todos: data.todos.filter(t => !reminders.has(t.id)),
    seatPlan: data.seatPlan && { ...data.seatPlan, seats: data.seatPlan.seats.map(id => ids.has(id) ? '' : id) },
    dutyGroups: data.dutyGroups.map(g => ({ ...g,
      members: g.start ? g.members.map(m=>keep(m)?m:{...m,studentId:''}) : g.members.filter(keep),
      ...(g.overrides && {overrides:Object.fromEntries(Object.entries(g.overrides).map(([date,list])=>
        [date,list.map(m=>keep(m)?m:{...m,studentId:''})]))}),
    })),
    ...(data.dormDuties && {dormDuties:data.dormDuties.map(m=>keep(m)?m:{...m,studentId:''})}),
    homework: data.homework.map(h => ({
      ...h, missingIds: h.missingIds.filter(id => !ids.has(id)), lateIds: h.lateIds.filter(id => !ids.has(id)),
    })),
  }
}

const columns = ['姓名', '性别', '学号', '电话', '家长姓名', '家长电话', '宿舍', '籍贯', '状态', '职务', '入学日期', '学籍号', '来源班级', '所学专业', '招生年份', '招生季度', '培养层次', '学制', '以前学历', '毕业学校', '出生日期', '民族', '兴趣爱好']
const keys = ['name', 'gender', 'studentNo', 'phone', 'parentName', 'parentPhone', 'dorm', 'hometown', 'status', 'role', 'enrollDate', 'schoolNo', 'sourceClass', 'major', 'admissionYear', 'admissionSeason', 'level', 'duration', 'priorEducation', 'graduationSchool', 'birthDate', 'ethnicity', 'interests'] as const
const textCell = /^[=+\-@＝＋－＠\t\r\n]|^0\d+$|^\d{15,}$/

function quoteCell(value: string) {
  const cell = String(value ?? '').trim()
  return '"' + (textCell.test(cell) ? "'" : '') + cell.replaceAll('"', '""') + '"'
}

export function rosterCsv(students: Student[], includePrivate = false) {
  const indices = keys.map((_, i) => i).filter(i => includePrivate || (i < 11 && ![3, 4, 5, 7].includes(i)))
  return '\uFEFF' + [
    indices.map(i => columns[i]).join(','),
    ...students.map(s => indices.map(i => quoteCell(s[keys[i]]||'')).join(',')),
  ].join('\r\n')
}

function splitRows(input: string) {
  const source = input.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n')
  const first = source.split('\n').find(line => line.trim()) || ''
  const sep = first.includes('\t') ? '\t' : first.includes(',') ? ',' : '，'
  const rows: { row: string[]; line: number }[] = []
  let row: string[] = [], cell = '', quoted = false, line = 1, start = 1
  for (let i = 0; i <= source.length; i++) {
    const char = source[i] ?? '\n'
    if (char === '\n') line++
    if (char === '"' && quoted && source[i + 1] === '"') { cell += '"'; i++; continue }
    if (char === '"' && (quoted || cell.length === 0)) { quoted = !quoted; continue }
    if (quoted || (char !== sep && char !== '\n')) { cell += char; continue }
    let clean = cell.trim()
    if (clean.startsWith("'") && (textCell.test(clean.slice(1)) || /^'\d+$/.test(clean))) clean = clean.slice(1)
    row.push(clean)
    cell = ''
    if (char === '\n') {
      if (row.some(Boolean)) rows.push({ row, line: start })
      row = []
      start = line
    }
  }
  if (quoted) throw new Error('第 ' + start + ' 行的双引号未闭合')
  return rows
}

function validDate(text: string) {
  return !text || (/^\d{4}-\d\d-\d\d$/.test(text) && Number.isFinite(Date.parse(text)) &&
    new Date(text).toISOString().slice(0, 10) === text)
}

export function previewRoster(source: string, current: Student[], fallback: Student['gender'] | '') {
  const added: Omit<Student, 'id'>[] = []
  const errors: string[] = []
  let temp = 0, missingGender = 0, number = 1
  try {
    const rows = splitRows(source)
    const first = rows[0]?.row
    if (first?.some(h => /证件号|身份证|银行卡号|家庭联系人|家庭年总收入/.test(h))) {
      throw Error('请使用“导入学籍”读取学校学籍表，避免证件信息错列。')
    }
    const hasHeader = first?.includes('姓名')
    const aliases: Record<string, string> = { 联系电话: '电话', 学生电话: '电话', 家长: '家长姓名', 家长联系电话: '家长电话', 班级职务: '职务', 学生姓名: '姓名' }
    const header = hasHeader || first?.includes('学生姓名') ? rows.shift()!.row.map(v => Object.hasOwn(aliases, v) ? aliases[v] : v) : columns
    const duplicated = columns.find(col => header.indexOf(col) !== header.lastIndexOf(col))
    if (duplicated) throw new Error('表头中有重复的“' + duplicated + '”列，请先核对。')
    const positions = columns.map(column => header.indexOf(column))
    const numbers = new Set(current.map(s => normalizedNo(s.studentNo)))
    const schoolIds=new Set(current.map(s=>normalizedNo(s.schoolNo||'')).filter(Boolean))
    const names = new Set(current.map(s => s.name.trim()))
    const reserved = new Set(rows.map(({ row }) => normalizedNo(row[positions[2]])))
    for (const { row, line } of rows) {
      const [name, gender, no, phone, parentName, parentPhone, dorm, hometown, state, role, enrollDate, schoolNo] = positions.map(i => row[i] ?? '')
      const status = state || '在读'
      const skip = (message: string) => errors.push('第 ' + line + ' 行 · ' + message)
      if (row.length > header.length) { skip('列数过多，请检查表头或分隔符'); continue }
      if (!name) { skip('缺少姓名'); continue }
      if (gender && gender !== '男' && gender !== '女') { skip('性别应为男或女'); continue }
      if (no && numbers.has(normalizedNo(no))) { skip('学号重复 ' + no); continue }
      if (schoolNo && schoolIds.has(normalizedNo(schoolNo))) { skip('学籍号重复');continue }
      if (!no && names.has(name)) { skip('已有同名学生，请补充学号'); continue }
      if (!STATUSES.some(s => s === status)) { skip('未知学籍状态'); continue }
      if (!validDate(enrollDate)) { skip('入学日期请用年-月-日，如 2026-09-01'); continue }
      const extra = Object.fromEntries(keys.slice(12).flatMap((key,i)=> row[positions[12+i]] ? [[key,row[positions[12+i]]]] : []))
      if (extra.birthDate && !validDate(extra.birthDate)) { skip('出生日期格式不正确');continue }
      if (!gender) missingGender++
      const resolvedGender = gender || fallback
      if (resolvedGender !== '男' && resolvedGender !== '女') continue
      let studentNo = no
      if (!studentNo) {
        do { studentNo = '临时-' + String(number++).padStart(3, '0') } while (numbers.has(studentNo) || reserved.has(studentNo))
        temp++
      }
      numbers.add(normalizedNo(studentNo))
      if(schoolNo)schoolIds.add(normalizedNo(schoolNo))
      names.add(name)
      added.push({ ...extra, name, ...(schoolNo&&{schoolNo}), gender: resolvedGender, studentNo, phone, parentName, parentPhone, dorm: dorm || '待分配', hometown, status: status as Student['status'], role, enrollDate })
    }
  } catch (err) {
    errors.push(err instanceof Error ? err.message : '文件格式有误')
  }
  return { added, errors, temp, missingGender }
}

