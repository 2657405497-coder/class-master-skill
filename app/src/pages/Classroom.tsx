import PhoneLeave from '@/components/PhoneLeave'
import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { Armchair, BookOpenCheck, CalendarDays, ChevronRight, ClipboardCheck, GraduationCap, LayoutGrid, ListChecks, PenLine, School, Sparkles, Star } from 'lucide-react'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import Buddy from '@/components/Buddy'
import { useStore, uid } from '@/lib/store'
import { CLASS_TIMETABLE, type AppData, type ConductRecord, type Student } from '@/lib/data'
import { isCadreMode } from '@/lib/mode'
import { editRoll, editWork, reportStart, statuses, workState, type WorkState } from './rollCore'
import { EmptyRoll, FillRoll, RollDate, StatusFilter, StudentSearch, Undo } from './RollTools'
import { useRoll, type Roll } from './useRoll'
import { QuickEntry, StudentSheet } from './ClassroomPanels'
import LiveClassroom from './LiveClassroom'
import { Pupil } from './RoomArtwork'

const tabs = {
  leave: {icon:CalendarDays,label:'请假'},
  daily: { icon: School, label: '日常' },
  attendance: { icon: ClipboardCheck, label: '考勤' },
  conduct: { icon: Sparkles, label: '点评' },
  grades: { icon: GraduationCap, label: '成绩' },
  homework: { icon: BookOpenCheck, label: '作业' },
}
type Mode = keyof typeof tabs
const conductActions = [
  { points: 1, category: '好人好事' }, { points: 2, category: '出勤表现' }, { points: 2, category: '技能竞赛' },
  { points: -1, category: '课堂纪律' }, { points: -2, category: '宿舍卫生' }, { points: -3, category: '违纪处理' },
]
const workOptions: WorkState[] = ['正常', '未交', '迟交']

function classResults(data: AppData) {
  const exams = new Set(data.grades.map(g => g.exam))
  const latest = Array.from(exams).at(-1)
  const scores = new Map<string, number[]>()
  for (const g of data.grades) {
    if (g.exam !== latest) continue
    const arr = scores.get(g.studentId) ?? []
    arr.push(g.score)
    scores.set(g.studentId, arr)
  }
  const averages = new Map<string, number>()
  for (const [sid, arr] of scores) averages.set(sid, Math.round(arr.reduce((a, v) => a + v, 0) / arr.length))
  return { latest, averages }
}

export default function Classroom() {
  const { data } = useStore()
  const cadre = isCadreMode()
  const [params, setParams] = useSearchParams()
  const modes: Mode[] = cadre ? data.classInfo.leaveOnly?['leave']:['attendance', 'homework', 'leave'] : Object.keys(tabs).filter(k=>k!=='leave') as Mode[]
  const mode = modes.find(m => m === params.get('tab')) ?? modes[0]
  const roll = useRoll(mode === 'attendance' ? params.get('date') : null, cadre)
  const displayDay = mode === 'attendance' ? roll.date : roll.now
  const [studentId, setStudentId] = useState('')
  const [choice, setChoice] = useState(params.get('task') ?? '')
  const tasks = data.homework.filter(h => !h.done)
  const task = tasks.find(h => h.id === choice) ?? (!choice ? tasks[0] : undefined)
  const [seating, setSeating] = useState(!!data.seatPlan && !cadre)
  const [studio,setStudio] = useState(!cadre)
  const { averages, latest } = useMemo(() => classResults(data), [data])
  const byId = new Map(roll.students.map(s => [s.id, s]))
  const selected = byId.get(studentId)
  const seatMap = data.seatPlan
  const usePlan = !!(seatMap && seating && !roll.query && (mode !== 'attendance' || roll.filter === '全部'))
  const taken = new Set<string>()
  const positions = usePlan ? seatMap.seats.map(id => {
    if (!byId.has(id) || taken.has(id)) return null
    taken.add(id)
    return byId.get(id)
  }) : []
  const remaining = usePlan ? roll.visible.filter(s => !taken.has(s.id)) : []
  const courses = (data.classInfo.timetable ?? CLASS_TIMETABLE)[new Date(roll.now).getUTCDay()] ?? []
  const showEntry = !cadre && params.get('entry') === '1'

  function navigate(target: Mode, entry = false) {
    const next = new URLSearchParams(params)
    next.set('tab', target)
    if (entry) next.set('entry', '1')
    else next.delete('entry')
    if (!cadre) {
      if (target === 'attendance') next.set('date', roll.date)
      else {
        next.delete('date')
        if (roll.date !== roll.now) roll.changeDate(roll.now)
      }
    }
    setParams(next, { replace: true, preventScrollReset: true })
    if (target !== mode) roll.setFilter('全部')
    setStudentId('')
  }

  function desk(s: Student, scene = false) {
    const status = roll.records.get(s.id)
    const grade = averages.get(s.id)
    const state = mode === 'homework' ? task && workState(task, s.id) : status
    const text = mode === 'grades' ? grade === undefined ? '未录入' : grade + ' 分'
      : mode === 'homework' ? state ?? '暂无作业'
      : cadre&&status==='事假'?'请假':status ?? (roll.excused.has(s.id) ? '已批假' : '未登记')
    return <button className="cr-desk" key={s.id} title={s.name + ' · ' + text}
      data-status={mode === 'grades' ? undefined : state} onClick={() => setStudentId(s.id)}
      disabled={mode === 'homework' && !task}>
      {scene ? <Pupil s={s}/> : !cadre && <Buddy id={s.id} gender={s.gender} size={36} />}
      <b>{s.name}</b><small>{text}</small>
    </button>
  }

  return <div className="cr-app">
    <header className="cr-heading">
      <div>
        <h1>{cadre ? data.classInfo.leaveOnly?'请假登记':'班级值勤' : '我的教室'}</h1>
        <p>{roll.students.length} 人 · {displayDay} · 星期{'日一二三四五六'[new Date(displayDay).getUTCDay()]}</p>
      </div>
      {!cadre && <div className="cr-line">
        <Link to="/seats" className="cr-btn"><Armchair size={16} />座位与值日</Link>
        <button className="cr-btn cr-primary" onClick={() => navigate(mode, true)}><PenLine size={15} />快速记账</button>
      </div>}
    </header>
    <section className={'cr-card cr-room'+(studio?' cr-studio':'')}>
      <div className="cr-toolbar">
        <div className="cr-tabs cr-modes">
          {modes.map(m => {
            const Icon = tabs[m].icon
            return <button key={m} aria-pressed={mode === m} onClick={() => navigate(m)}><Icon size={16} />{tabs[m].label}</button>
          })}
        </div>
        {mode === 'attendance' && !cadre ? <RollDate roll={roll} /> : !cadre && <div className="cr-line">
          {studio && <StudentSearch roll={roll} />}
          {!studio && <Link className="cr-link" to="/attendance">考勤管理<ChevronRight size={15} /></Link>}
          <button className="cr-btn" onClick={()=>setStudio(!studio)}>{studio?<LayoutGrid size={15}/>:<School size={15}/>}{studio?'简洁名单':'动态教室'}</button>
        </div>}
      </div>
      {mode==='leave'?<PhoneLeave/>:<>
      {mode === 'attendance' && <div className="cr-toolbar cr-strip">
        <div className="cr-line">
          <span>已登记 <b>{roll.records.size} / {roll.students.length}</b></span>
          <span>出勤 <b>{roll.counts.出勤}</b></span>
          <span>异常 <b>{roll.records.size - roll.counts.出勤}</b></span>
          <span>未登记 <b>{roll.pending.length}</b></span>
        </div>
        <FillRoll roll={roll} />
      </div>}
      {mode === 'homework' && <div className="cr-toolbar cr-strip">
        {tasks.length ? <>
          <select className="cr-select cr-task" value={task?.id ?? ''} aria-label="选择作业" onChange={e => setChoice(e.target.value)}>
            {!task && <option value="" disabled>请重新选择作业</option>}
            {tasks.map(h => <option key={h.id} value={h.id}>{h.subject} · {h.title}（{h.deadline}）</option>)}
          </select>
          {task && <span>未交 <b>{task.missingIds.length}</b> 人 迟交 <b>{task.lateIds.length}</b> 人</span>}
        </> : <span>暂无待收作业</span>}
        {!cadre && <Link to="/homework" className="cr-link">管理作业 <ChevronRight size={15} /></Link>}
      </div>}
      {mode === 'grades' && <div className="cr-toolbar cr-strip">
        <span>{latest ? '最近一次考试 · ' + latest + ' · 已录入科目的平均分' : '还没有成绩记录'}</span>
        <Link to="/grades" className="cr-link">成绩管理 <ChevronRight size={15} /></Link>
      </div>}
      {(!studio || mode==='attendance' || !!roll.notice || !!seatMap) && <div className="cr-toolbar">
        <div className="cr-line">
          {(!studio || mode==='attendance') && <StudentSearch roll={roll} />}
          {mode==='attendance' && !cadre && <button className="cr-btn" onClick={()=>setStudio(!studio)}>{studio?'简洁名单':'动态教室'}</button>}
          {mode === 'attendance' && <StatusFilter roll={roll} />}
          {seatMap && <button className="cr-btn" aria-pressed={usePlan} onClick={() => {
            if (!usePlan) { roll.setQuery(''); roll.setFilter('全部') }
            setSeating(!usePlan)
          }}>{usePlan ? <LayoutGrid size={15} /> : <Armchair size={15} />}{usePlan ? '名单' : '座位图'}</button>}
        </div>
        <div className="cr-line cr-actions">
          {!roll.notice && <span className="cr-caption">{mode === 'daily' || mode === 'grades' ? '点击学生查看档案' : mode === 'conduct' ? '点击学生进行加减分' : mode === 'attendance' ? '点击学生选择考勤状态' : '点击学生标记作业状态'}</span>}
          {(roll.notice || mode !== 'daily') && <Undo roll={roll} />}
        </div>
      </div>}
      {studio && <LiveClassroom roll={roll} positions={positions} columns={seatMap?.cols ?? 7} remaining={remaining}
        daily={mode==='daily'} name={data.classInfo.className} renderDesk={desk}/>}
      {!cadre && mode === 'daily' && <div className="cr-board">
        <div><CalendarDays size={16} />今日课程</div>
        {courses.length ? courses.map((course, i) => <span key={i}><small>{course.period}</small>{course.course}{course.teacher && <small>{course.teacher}</small>}</span>)
          : <span>今天没有课程安排</span>}
        <small>班主任 · {data.classInfo.teacher || '未设置'}</small>
      </div>}
      {!studio && usePlan && <div className="cr-map">
        <div style={{ minWidth: 84 * seatMap.cols }}>
          <div className="cr-platform">讲 台</div>
          <div className="cr-desks" style={{ gridTemplateColumns: 'repeat(' + seatMap.cols + ',minmax(0,1fr))' }}>
            {positions.map((student, i) => student ? desk(student) : <div key={'empty-' + i} className="cr-vacant">空座</div>)}
          </div>
        </div>
      </div>}
      {!studio && remaining.length > 0 && <p className="cr-caption">未排入座位的学生 · {remaining.length} 人</p>}
      {!studio && <div className="cr-desks">{(usePlan ? remaining : roll.visible).map(s=>desk(s))}</div>}
      {!roll.visible.length && <EmptyRoll roll={roll} />}
      </>}
    </section>
    {!cadre && mode === 'daily' && <Summary data={data} roll={roll} />}
    {selected && (mode === 'daily' || mode === 'grades')
      ? <StudentSheet student={selected} averages={averages} onClose={() => setStudentId('')} />
      : <Dialog open={!!selected} onOpenChange={open => { if (!open) setStudentId('') }}>
        {selected && <DialogContent className="cr-dialog" onKeyDown={event => {
          if (cadre || mode !== 'attendance' || event.repeat || event.altKey || event.ctrlKey || event.metaKey || !/^[1-6]$/.test(event.key)) return
          event.preventDefault()
          roll.mark(selected, statuses[Number(event.key) - 1])
          setStudentId('')
        }}>
          <DialogHeader>
            <DialogTitle>{selected.name}{!cadre && <small className="cr-ident">{selected.studentNo}</small>}</DialogTitle>
            <DialogDescription>
              {mode === 'attendance' && roll.date + ' · 当前' + (roll.records.get(selected.id) ?? '未登记') + (cadre ? '' : ' · 可按数字 1–6 选择')}
              {mode === 'homework' && (task?.title ?? '作业已归档，请重新选择')}
              {mode === 'conduct' && roll.now + ' · 选择一项记录后自动关闭'}
            </DialogDescription>
          </DialogHeader>
          {mode === 'attendance' && <>
            {roll.excused.has(selected.id) && <p className="cr-explain">当日已批准请假，请先核实再选择考勤状态。</p>}
            {cadre&&<button className="cr-link" onClick={()=>navigate('leave')}>请假进度与代录</button>}
            <div className="cr-choices">{statuses.filter(status=>!cadre||(!['病假','事假'].includes(status)&&!roll.excused.has(selected.id)&&roll.records.get(selected.id)!=='事假')).map(status => <button key={status} data-status={status}
              aria-pressed={roll.records.get(selected.id) === status}
              onClick={() => { roll.mark(selected, status); setStudentId('') }}>{status}</button>)}</div>
            {roll.records.has(selected.id) && (!cadre||(!roll.excused.has(selected.id)&&roll.records.get(selected.id)!=='事假')) && <button className="cr-btn" onClick={() => { roll.mark(selected, null); setStudentId('') }}>恢复为未登记</button>}
          </>}
          {mode === 'conduct' && <div className="cr-choices cr-conduct">{conductActions.map(({ points, category }) =>
            <button key={category} data-status={points > 0 ? '出勤' : '旷课'} onClick={() => {
              const note: ConductRecord = { id: uid(), studentId: selected.id, date: roll.now, kind: points > 0 ? '加分' : '减分',
                points: Math.abs(points), category, reason: category }
              roll.commit(editRoll(data, roll.now, new Map(), [note], selected.name + ' · ' + note.kind + ' ' + note.points, uid))
              setStudentId('')
            }}>{points > 0 ? '+' : ''}{points} {category}</button>)}</div>}
          {mode === 'homework' && task && <div className="cr-choices">{workOptions.map(value =>
            <button key={value} data-status={value} aria-pressed={workState(task, selected.id) === value}
              onClick={() => { roll.commit(editWork(task, selected, value)); setStudentId('') }}>{value}</button>)}</div>}
        </DialogContent>}
      </Dialog>}
    {!cadre && <QuickEntry open={showEntry} onClose={() => navigate(mode)} roll={roll} />}
  </div>
}

function Summary({ data, roll }: { data: AppData; roll: Roll }) {
  const monday = reportStart(roll.now, 'week')
  const stars = roll.students.map(s => ({
    s, points: data.conduct.filter(c => c.studentId === s.id && c.kind === '加分' && c.date >= monday && c.date <= roll.now)
      .reduce((sum, c) => sum + c.points, 0),
  })).filter(e => e.points).sort((a, b) => b.points - a.points).slice(0, 3)
  const next = data.keyDates.filter(k => k.date >= roll.now).sort((a, b) => a.date.localeCompare(b.date))[0]
  const days = next ? (Date.parse(next.date) - Date.parse(roll.now)) / 86400000 : 0
  const todos = data.todos.filter(t => !t.done).sort((a, b) => a.date.localeCompare(b.date)).slice(0, 3)
  return <div className="cr-summary">
    <Link to="/conduct" className="cr-card">
      <h2><Star size={16} />本周之星</h2>
      {stars.length ? stars.map(({ s, points }) => <p key={s.id}>{s.name}<b>+{points} 分</b></p>) : <p>本周暂无加分记录</p>}
    </Link>
    <Link to="/keydates" className="cr-card">
      <h2><CalendarDays size={16} />最近节点</h2>
      {next ? <><p>{next.title}</p><p>{next.date}<b>{days ? '还有 ' + days + ' 天' : '今天'}</b></p></> : <p>暂无即将到来的节点</p>}
    </Link>
    <Link to="/todo" className="cr-card">
      <h2><ListChecks size={16} />待办事项</h2>
      {todos.length ? todos.map(t => <p key={t.id}>{t.title}<b>{t.date.slice(5)}</b></p>) : <p>暂无待办事项</p>}
    </Link>
  </div>
}
