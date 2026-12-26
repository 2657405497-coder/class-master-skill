import {active} from '../lib/leave.ts'
import type { AppData, AttendanceRecord, AttStatus, ConductRecord, HomeworkTask, Student } from '@/lib/data'

export const statuses: AttStatus[] = ['出勤', '迟到', '早退', '病假', '事假', '旷课']
export type RollFilter = AttStatus | '全部' | '未登记' | '异常'

/** Parse already-local calendar strings as UTC dates to avoid DST and offset drift. */
export function shiftDay(date: string, days: number) {
  const d = new Date(date + 'T00:00:00Z')
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}

export function validDate(date: string | null, max: string): date is string {
  return !!date && /^\d{4}-\d{2}-\d{2}$/.test(date) && date >= '0001-01-01' && date <= max &&
    !isNaN(Date.parse(date)) && shiftDay(date, 0) === date
}

export function reportStart(date: string, range: 'week' | 'month' | 'all') {
  if (range === 'week') return shiftDay(date, -((new Date(date).getUTCDay() + 6) % 7))
  return range === 'month' ? date.slice(0, 8) + '01' : ''
}

export function tally(records: Iterable<AttStatus>) {
  const total = { 出勤: 0, 迟到: 0, 早退: 0, 病假: 0, 事假: 0, 旷课: 0 }
  let count = 0
  for (const value of records) {
    if (!statuses.includes(value)) continue
    count++
    total[value]++
  }
  const present = total.出勤 + total.迟到 + total.早退
  return { ...total, count, present, rate: count ? Math.round(100 * present / count) : null }
}

export function dailyRoll(data: AppData, date: string, cadre: boolean, stamp?:string) {
  const students = data.students.filter(s => cadre || s.status === '在读')
  const ids = new Set(students.map(s => s.id))
  const records = new Map<string, AttStatus>()
  for (const r of data.attendance) {
    if (r.date === date && ids.has(r.studentId)) records.set(r.studentId, r.status)
  }
  const excused = new Set(cadre
    ? data.classInfo.excusedToday ?? []
    : data.leaves.filter(l => active(l,date,stamp)).map(l => l.studentId))
  const pending = students.filter(s => !records.has(s.id))
  const available = pending.filter(s => !excused.has(s.id))
  return { students, records, excused, pending, available, counts: tally(records.values()) }
}

export function matchesStudent(s: Student, query: string) {
  const q = query.trim().toLocaleLowerCase()
  return !q || s.name.toLocaleLowerCase().includes(q) || !!s.studentNo?.toLocaleLowerCase().includes(q)
}

export function matchesFilter(status: AttStatus | undefined, filter: RollFilter) {
  return filter === '全部' || (filter === '异常' ? !!status && status !== '出勤' : (status ?? '未登记') === filter)
}

/** Undo patches only the touched student/day pairs, never rewrites a remote edit. */
export interface Change {
  label: string
  matches: (data: AppData, undo: boolean) => boolean
  write: (data: AppData, undo: boolean) => AppData
}

export function editRoll(
  data: AppData, date: string, marks: Map<string, AttStatus | null>, notes: ConductRecord[],
  label: string, uid: () => string,
): Change | null {
  const changes = new Map(marks)
  const existing = new Map(data.attendance.filter(r => r.date === date).map(r => [r.studentId, r]))
  for (const [sid, status] of changes) {
    if ((existing.get(sid)?.status ?? null) === status) changes.delete(sid)
  }
  if (!changes.size && !notes.length) return null
  const touched = (r: AttendanceRecord) => r.date === date && changes.has(r.studentId)
  const before = data.attendance.filter(touched)
  const after: AttendanceRecord[] = []
  for (const [studentId, status] of changes) {
    if (status) after.push({ id: existing.get(studentId)?.id ?? uid(), date, studentId, status })
  }
  const noteIds = new Set(notes.map(n => n.id))
  const same = (a: AttendanceRecord[], b: AttendanceRecord[]) =>
    a.length === b.length && a.every(r => b.some(s => s.id === r.id && s.status === r.status && s.studentId === r.studentId))
  const matches = (d: AppData, undo: boolean) =>
    same(d.attendance.filter(touched), undo ? after : before) &&
    notes.every(n => {
      const current = d.conduct.find(c => c.id === n.id)
      return undo ? !!current && (Object.keys(n) as (keyof ConductRecord)[]).every(k => current[k] === n[k]) : !current
    })
  return {
    label,
    matches,
    write: (d, undo) => !matches(d, undo) ? d : {
      ...d,
      attendance: changes.size ? [...d.attendance.filter(r => !touched(r)), ...(undo ? before : after)] : d.attendance,
      conduct: !notes.length ? d.conduct : undo ? d.conduct.filter(c => !noteIds.has(c.id)) : [...notes, ...d.conduct],
    },
  }
}

export type WorkState = '正常' | '未交' | '迟交'
export function workState(hw: HomeworkTask, id: string): WorkState {
  return hw.missingIds.includes(id) ? '未交' : hw.lateIds.includes(id) ? '迟交' : '正常'
}

export function editWork(hw: HomeworkTask, s: Student, next: WorkState): Change | null {
  const before = workState(hw, s.id)
  if (before === next) return null
  const matches = (d: AppData, undo: boolean) => d.homework.some(
    h => h.id === hw.id && !h.done && workState(h, s.id) === (undo ? next : before))
  return {
    label: s.name + ' · ' + next,
    matches,
    write: (d, undo) => {
      if (!matches(d, undo)) return d
      const state = undo ? before : next
      const set = (ids: string[], include: boolean) => {
        const rest = ids.filter(id => id !== s.id)
        return include ? [...rest, s.id] : rest
      }
      return {
        ...d, homework: d.homework.map(h => h.id !== hw.id ? h : {
          ...h, missingIds: set(h.missingIds, state === '未交'), lateIds: set(h.lateIds, state === '迟交'),
        }),
      }
    },
  }
}

export type QuickItem =
  | { error: string }
  | { student: Student; status: AttStatus; hasNote: boolean }
  | { student: Student; points: number; category: string; reason: string }

export function parseQuick(text: string, students: Student[]): QuickItem[] {
  const attendees = new Set<string>()
  const notes = new Set<string>()
  return text.split(/[\n；;]+/).map(l => l.trim()).filter(Boolean).map((line): QuickItem => {
    const [code, ...rest] = line.split(/[\s,，、]+/)
    const candidates = students.filter(s => s.name === code || s.studentNo === code)
    if (!candidates.length) return { error: '未找到在读学生「' + code + '」' }
    if (candidates.length !== 1) return { error: '「' + code + '」有重名，请改用学号' }
    const student = candidates[0]
    const info = rest.join(' ')
    const signed = info.match(/^([+＋\-－加扣减])\s*(\d+)(?:分)?(?![\d.．])(.*)$/)
    if (signed) {
      const amount = Number(signed[2])
      if (!Number.isSafeInteger(amount) || amount < 1) return { error: '分值需为正整数' }
      const points = '+＋加'.includes(signed[1]) ? amount : -amount
      const [label, ...detail] = signed[3].trim().split(/[:：]/)
      const category = label.trim() || (points > 0 ? '好人好事' : '课堂纪律')
      const reason = detail.join('：').trim() || category
      const key = JSON.stringify([student.id, points, category, reason])
      if (notes.has(key)) return { error: student.name + ' 的点评重复' }
      notes.add(key)
      return { student, points, category, reason }
    }
    const status = statuses.find(s => info === s || info.startsWith(s + ' '))
    if (!status) return { error: '请使用「姓名 迟到」或「学号 +2 好人好事」等格式' }
    if (statuses.some(other => info.slice(status.length).includes(other)) || /[+＋\-－加扣减]\s*\d/.test(info)) {
      return { error: '请将不同的记录分行填写' }
    }
    if (attendees.has(student.id)) return { error: student.name + ' 当天只能登记一种考勤状态' }
    attendees.add(student.id)
    return { student, status, hasNote: info !== status }
  })
}
