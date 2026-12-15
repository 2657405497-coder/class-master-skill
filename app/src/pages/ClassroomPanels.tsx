import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet'
import Buddy from '@/components/Buddy'
import type { AttStatus, ConductRecord, Student } from '@/lib/data'
import { uid, useStore } from '@/lib/store'
import { editRoll, parseQuick, tally } from './rollCore'
import type { Roll } from './useRoll'

export function StudentSheet({ student: s, averages, onClose }: {
  student: Student; averages: Map<string, number>; onClose: () => void
}) {
  const { data } = useStore()
  const mine = (r: { studentId: string }) => r.studentId === s.id
  const exams = new Map<string, number[]>()
  for (const g of data.grades.filter(mine)) {
    const scores = exams.get(g.exam) ?? []
    scores.push(g.score)
    exams.set(g.exam, scores)
  }
  const score = averages.get(s.id)
  const scores = data.students.filter(x => x.status === '在读' && averages.has(x.id)).map(x => averages.get(x.id)!)
  const rank = score === undefined ? null : 1 + scores.filter(n => n > score).length
  const conduct = data.conduct.filter(mine)
  const net = conduct.reduce((sum, item) => sum + (item.kind === '加分' ? item.points : -item.points), 0)
  const talks = data.talks.filter(mine)
  const attendance = tally(new Map(data.attendance.filter(mine).map(a => [a.date, a.status])).values())
  const tags = [s.role]
  if (conduct.some(c => c.category === '技能竞赛' && c.kind === '加分')) tags.push('技能竞赛获表扬')
  if (conduct.some(c => c.category === '好人好事' && c.kind === '加分')) tags.push('好人好事')
  if (attendance.count && attendance.出勤 === attendance.count) tags.push('全勤')
  if (talks.some(x => x.mood === '需关注')) tags.push('谈话需跟进')
  if (score !== undefined && score >= 85) tags.push('最近均分达 85 分')
  const records = [
    ...conduct.map(c => ({ date: c.date, label: (c.kind === '加分' ? '+' : '−') + c.points + ' ' + c.category + (c.reason !== c.category ? ' · ' + c.reason : '') })),
    ...talks.map(t => ({ date: t.date, label: '谈心 · ' + t.topic })),
    ...data.contacts.filter(mine).map(c => ({ date: c.date, label: '家校 · ' + c.content.slice(0, 28) })),
  ].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 6)
  const query = '?student=' + encodeURIComponent(s.id)
  return <Sheet open onOpenChange={open => { if (!open) onClose() }}>
    <SheetContent className="cr-sheet overflow-auto w-full sm:max-w-md">
      <div className="cr-line">
        <Buddy id={s.id} gender={s.gender} size={60} />
        <div>
          <SheetTitle>{s.name}</SheetTitle>
          <SheetDescription>{[s.studentNo, s.gender, s.dorm && '宿舍 ' + s.dorm, s.hometown].filter(Boolean).join(' · ')}</SheetDescription>
        </div>
      </div>
      <div className="cr-sheet-facts">
        <div><b>{score ?? '—'}</b>最近均分</div>
        <div><b>{rank ? rank + '/' + scores.length : '—'}</b>班级排名</div>
        <div><b>{net > 0 && '+'}{net}</b>德育净分</div>
      </div>
      <div className="cr-issues">{[...new Set(tags)].filter(Boolean).map(t => <span key={t}>{t}</span>)}</div>
      <p className="cr-caption">已登记 {attendance.count} 天 · 出勤率 {attendance.rate === null ? '—' : attendance.rate + '%'}</p>
      {!!exams.size && <section>
        <h3>历次考试均分</h3>
        {[...exams].map(([exam, values]) => {
          const mean = Math.round(values.reduce((a, b) => a + b, 0) / values.length)
          return <div key={exam} className="cr-score"><span>{exam}</span><div className="cr-track"><i style={{ width: Math.min(mean, 100) + '%' }} /></div><b>{mean}</b></div>
        })}
      </section>}
      <section>
        <h3>最近记录</h3>
        {records.length ? records.map((r, i) => <p className="cr-record" key={i}><time>{r.date.slice(5)}</time>{r.label}</p>) : <p className="cr-caption">暂无谈话、点评或家校沟通记录</p>}
      </section>
      <div className="cr-line">
        <Link className="cr-btn" to={'/talks' + query + '&new=1'}>记一次谈心</Link>
        <Link className="cr-btn" to={'/parents' + query + '&new=1'}>联系家长</Link>
        <Link className="cr-btn cr-primary" to={'/students' + query}>完整档案</Link>
      </div>
    </SheetContent>
  </Sheet>
}

export function QuickEntry({ roll, open, onClose }: { roll: Roll; open: boolean; onClose: () => void }) {
  const { data } = useStore()
  const [draft, setDraft] = useState('')
  const parsed = useMemo(() => parseQuick(draft, roll.students), [draft, roll.students])
  const valid = parsed.length > 0 && parsed.every(p => !('error' in p))
  const [feedback, setFeedback] = useState('')
  function submit() {
    if (!valid) return
    const marks = new Map<string, AttStatus>()
    const notes: ConductRecord[] = []
    for (const item of parsed) {
      if ('error' in item) return
      if ('status' in item) marks.set(item.student.id, item.status)
      else notes.push({ id: uid(), studentId: item.student.id, kind: item.points > 0 ? '加分' : '减分',
        points: Math.abs(item.points), date: roll.date, category: item.category, reason: item.reason })
    }
    const edit = editRoll(data, roll.date, marks, notes, '已处理 ' + parsed.length + ' 条记录', uid)
    if (!edit) { setFeedback('这些状态与现有记录相同，无需重复登记。'); return }
    roll.commit(edit)
    setDraft('')
    setFeedback('')
    onClose()
  }
  return <Dialog open={open} onOpenChange={value => { if (!value) onClose() }}>
    <DialogContent className="cr-dialog">
      <DialogHeader>
        <DialogTitle>快速记账 · {roll.date}</DialogTitle>
        <DialogDescription>每行输入一条考勤或点评。重名时可用学号，确认后统一登记。</DialogDescription>
      </DialogHeader>
      <textarea aria-label="批量记录" rows={5} value={draft} onChange={e => { setDraft(e.target.value); setFeedback('') }}
        placeholder={'姓名 迟到\n学号 +2 好人好事：主动擦黑板\n姓名 -1 课堂纪律'} />
      {!!parsed.length && <div className="cr-preview" aria-live="polite">{parsed.map((p, i) => {
        if ('error' in p) return <p key={i} data-status="旷课">{i + 1}. {p.error}</p>
        const existing = roll.records.get(p.student.id)
        return <p key={i}>
          {i + 1}. {p.student.name} · {'status' in p ? <>
            {existing && existing + ' → '}{p.status}
            {roll.excused.has(p.student.id) && <b>（已批假，请核实）</b>}
            {p.hasNote && <b>（只登记考勤状态，备注不会保存）</b>}
          </> : (p.points > 0 ? '+' : '') + p.points + ' ' + p.category + (p.reason === p.category ? '' : ' · ' + p.reason)}
        </p>
      })}</div>}
      {feedback && <p className="cr-explain">{feedback}</p>}
      <DialogFooter>
        <button className="cr-btn" onClick={onClose}>取消</button>
        <button className="cr-btn cr-primary" disabled={!valid} onClick={submit}>确认入账{parsed.length ? ' · ' + parsed.length + ' 条' : ''}</button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
}
