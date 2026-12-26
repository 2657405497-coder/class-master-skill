import type { AppData, DutyGroup, DutyMember } from './data'

type Roster = Pick<AppData, 'students' | 'leaves' | 'attendance'>

// Arithmetic on calendar dates, independent of the teacher's timezone and DST.
export function shiftDay(date: string, count: number) {
  const d = new Date(date + 'T00:00:00Z')
  if (!Number.isFinite(d.valueOf()) || d.toISOString().slice(0, 10) !== date) return ''
  d.setUTCDate(d.getUTCDate() + count)
  return d.getUTCFullYear() > 9999 || d.getUTCFullYear() < 1 ? '' : d.toISOString().slice(0, 10)
}

export function monday(date: string) {
  return shiftDay(date, -((new Date(date + 'T00:00:00Z').getUTCDay() + 6) % 7))
}

export function weekDates(start: string) {
  return Array.from({length:7}, (_,i) => shiftDay(start,i))
}

export function dutyForDate(groups: DutyGroup[], date: string): DutyMember[] | undefined {
  const group = groups.find(g => g.start && date >= g.start && date <= shiftDay(g.start, 6))
  return group?.overrides?.[date] ?? group?.members
}

export function unavailable(data: Roster, date: string): Map<string,string> {
  const result = new Map<string,string>()
  for (const a of data.attendance) {
    if (a.date !== date) continue
    if (a.status === '病假' || a.status === '事假') result.set(a.studentId, '请假')
    if (a.status === '旷课' || a.status === '早退') result.set(a.studentId, '不在校')
  }
  for (const l of data.leaves) {
    if (l.status === '已批准' && l.start <= date && date <= l.end && (!l.returnedAt || date < l.returnedAt.slice(0,10))) result.set(l.studentId, '请假')
  }
  for (const s of data.students) if (s.status !== '在读') result.set(s.id, '非在读')
  return result
}

export function conflicts(data: Roster, dates: string[]) {
  const reasons = new Map<string, string>()
  for (const date of dates) {
    for (const [id, reason] of unavailable(data, date)) {
      if (!reasons.has(id)) reasons.set(id, dates.length > 1 && reason !== '非在读' ? date.slice(5) + ' ' + reason : reason)
    }
  }
  for (const s of data.students) if (s.status !== '在读') reasons.set(s.id,'非在读')
  return reasons
}

export function issues(members: DutyMember[], active: Set<string>, blocked: Map<string,string>) {
  const seen = new Set<string>()
  return members.map(({studentId:id}) => {
    if (!id) return '待安排'
    if (blocked.has(id)) return blocked.get(id)!
    if (!active.has(id)) return '已离班'
    if (seen.has(id)) return '重复'
    seen.add(id)
    return ''
  })
}

// Keep the positions (and job labels) fixed when the teacher swaps two students.
export function assign(members: DutyMember[], slot: number, id: string, available: Set<string>) {
  const old = members[slot]?.studentId
  if (old === undefined || old === id || (id && !available.has(id))) return members
  const other = id ? members.findIndex(m => m.studentId === id) : -1
  return members.map((m,i) => {
    if (i === slot) return {...m, studentId:id}
    if (i === other) return {...m, studentId:available.has(old) ? old : ''}
    return m
  })
}

// Count actual assignments, including dated replacements. Unused periods are not counted.
export function workload(groups: DutyGroup[]) {
  const counts = new Map<string,number>()
  for (const g of groups) {
    for (const date of g.start ? weekDates(g.start) : ['']) {
      for (const {studentId} of g.overrides?.[date] ?? g.members) {
        if (studentId) counts.set(studentId, (counts.get(studentId) ?? 0) + 1)
      }
    }
  }
  return counts
}

export function fillDuties(members: DutyMember[], active: Set<string>, blocked: Map<string,string>, groups: DutyGroup[]) {
  const warnings = issues(members,active,blocked)
  const used = new Set(members.filter((_,i)=>!warnings[i]).map(m=>m.studentId))
  const counts = workload(groups)
  const queue = [...active].filter(id => !used.has(id) && !blocked.has(id))
    .sort((a,b) => (counts.get(a) ?? 0) - (counts.get(b) ?? 0))
  // Keep an unresolved absence visible if no substitute is available.
  return members.map((m,i) => warnings[i] && queue.length ? {...m, studentId:queue.shift()!} : m)
}

export function makeDuties(data: Roster, start: string, weeks: number, roles: string[], uid: () => string) {
  const groups: DutyGroup[] = []
  const active = new Set(data.students.filter(s => s.status === '在读').map(s => s.id))
  for (let i=0; i<weeks; i++) {
    const first = shiftDay(start, i*7)
    const slots = roles.map(role => ({role, studentId:''}))
    const members = fillDuties(slots,active,conflicts(data,weekDates(first)),groups)
    groups.push({id:uid(), start:first, label:'第'+(i+1)+'周', members})
  }
  return groups
}

// A day's assignments form a snapshot. Later base edits must not overwrite a substitution.
export function editDuties(group: DutyGroup, date: string | null, rows: DutyMember[]) {
  if (!date) return {...group, members:rows}
  return {...group, overrides:{...group.overrides, [date]:rows}}
}

export function revertDay(group: DutyGroup, date: string) {
  const overrides = {...group.overrides}
  delete overrides[date]
  return {...group, overrides}
}

export function dutyNotice(data: Roster, group: DutyGroup, date?: string) {
  const names = new Map(data.students.map(s=>[s.id,s.name]))
  const active = new Set(data.students.filter(s=>s.status==='在读').map(s=>s.id))
  function list(rows: DutyMember[], dates: string[]) {
    const warnings = issues(rows,active,conflicts(data,dates))
    return rows.map((r,i)=>r.role+' · '+(warnings[i]?'待安排':names.get(r.studentId))).join('、') || '未安排岗位'
  }
  if (date) return date+' 卫生值日\n'+list(group.overrides?.[date] ?? group.members,[date])
  const start = group.start
  if (!start) return group.label+'\n'+list(group.members,[])
  const dates = weekDates(start)
  const baseDays = dates.filter(d=>!group.overrides?.[d])
  const lines=[group.label+'（'+start+' 至 '+dates[6]+'）']
  // Only collapse days when their public assignments match exactly.
  const base = list(group.members,[])
  let combined = false
  for (const d of dates) {
    const line = list(group.overrides?.[d] ?? group.members,[d])
    if (baseDays.includes(d) && line === base) combined=true
    else lines.push(d+'  '+line)
  }
  if (combined) lines.splice(1,0,lines.length>1?'其余日期  '+base:base)
  return lines.join('\n')
}
