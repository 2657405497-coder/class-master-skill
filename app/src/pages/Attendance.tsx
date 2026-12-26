import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { Armchair, Check, Download, Eraser, Flag, ListChecks, ChartColumn } from 'lucide-react'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { useStore } from '@/lib/store'
import type { AttStatus, Student } from '@/lib/data'
import { reportStart, statuses, tally } from './rollCore'
import { EmptyRoll, FillRoll, RollDate, StatusFilter, StudentSearch, Undo } from './RollTools'
import { useRoll, type Roll } from './useRoll'

export default function Attendance() {
  const [params, setParams] = useSearchParams()
  const report = params.get('tab') === 'report'
  const roll = useRoll(params.get('date'))
  const { count, rate } = roll.counts
  const [confirm, setConfirm] = useState<{ student: Student; status: AttStatus; date: string } | null>(null)
  const abnormal = roll.students.filter(s => roll.records.has(s.id) && roll.records.get(s.id) !== '出勤')

  function mark(s: Student, status: AttStatus) {
    if (roll.records.get(s.id) === status) return
    if (roll.excused.has(s.id) && !['事假', '病假'].includes(status)) {
      setConfirm({ student: s, status, date: roll.date })
    } else roll.mark(s, status)
  }

  return <div className="cr-app">
    <header className="cr-heading">
      <div><h1>考勤管理</h1><p>{roll.date === roll.now ? '今天' : roll.date} · 在读 {roll.students.length} 人，{roll.pending.length} 人未登记</p></div>
      <RollDate roll={roll} />
    </header>
    <div className="cr-toolbar">
      <div className="cr-tabs">
        <button aria-pressed={!report} onClick={() => setParams({ date: roll.date })}><ListChecks size={16} />每日点名</button>
        <button aria-pressed={report} onClick={() => setParams({ date: roll.date, tab: 'report' })}><ChartColumn size={16} />统计报表</button>
      </div>
      <Link className="cr-link" to={'/classroom?tab=attendance&date=' + roll.date}><Armchair size={16} />按座位点名</Link>
    </div>
    {report ? <Report roll={roll} /> : <>
      <div className="cm-quick-roll">
        {(['未登记','异常','全部'] as const).map(k=><button key={k} aria-pressed={roll.filter===k} onClick={()=>{
          roll.setFilter(k);roll.setQuery('');document.getElementById('checklist')?.scrollIntoView({block:'start'})
        }}>{k} {k==='未登记'?roll.pending.length:k==='异常'?abnormal.length:roll.students.length}</button>)}
      </div>
      <section className="cr-card cr-stats">
        <div className="cr-meter">
          <div><b>{count}</b> / {roll.students.length} 人已登记<span>出勤率 <strong>{rate === null ? '—' : rate + '%'}</strong></span></div>
          <div className="cr-track"><i style={{ width: (roll.students.length ? count / roll.students.length * 100 : 0) + '%' }} /></div>
          <p className="cr-caption">出勤率按已登记人数计算，含迟到和早退。</p>
        </div>
        <div className="cr-counters">
          {statuses.map(status => <button key={status} data-status={status} aria-pressed={roll.filter === status}
            onClick={() => roll.setFilter(roll.filter === status ? '全部' : status)}>
            <strong>{roll.counts[status]}</strong><span>{status}</span>
          </button>)}
        </div>
      </section>

      <section id="checklist" className="cr-card cr-roll">
        <div className="cr-toolbar">
          <div className="cr-line"><StudentSearch roll={roll} /><StatusFilter roll={roll} /></div>
          <div className="cr-line cr-actions"><Undo roll={roll} /><FillRoll roll={roll} /></div>
        </div>
        {roll.pending.some(s => roll.excused.has(s.id)) && <p className="cr-explain">已批准请假的未登记学生将跳过一键签到，请核实后单独登记。</p>}
        <div className="cr-list">
          {roll.visible.map(s => {
            const status = roll.records.get(s.id)
            return <div className="cr-person" key={s.id}>
              <div className="cr-student">
                <b>{s.name}</b>
                <span>{s.studentNo}{s.role ? ' · ' + s.role : ''}</span>
                {roll.excused.has(s.id) && <small>已批假</small>}
                <em data-status={status}>{status ?? '未登记'}</em>
              </div>
              <div className="cr-options" role="group" aria-label={s.name + '的考勤'}>
                {statuses.map(st => <button key={st} aria-label={s.name + ' ' + st} data-status={st} aria-pressed={status === st} onClick={() => mark(s, st)}>
                  {status === st && <Check size={13} />}{st}
                </button>)}
                <button aria-label={'清除' + s.name + '的考勤'} title="恢复为未登记" disabled={!status} onClick={() => roll.mark(s, null)}><Eraser size={15} /></button>
              </div>
            </div>
          })}
        </div>
        {!roll.visible.length && <EmptyRoll roll={roll} />}
      </section>

      <section className="cr-card">
        <h2>异常记录 · {abnormal.length} 人</h2>
        {abnormal.length ? <div className="cr-issues">{abnormal.map(s => <span key={s.id} data-status={roll.records.get(s.id)}>{s.name} · {roll.records.get(s.id)}</span>)}</div>
          : <p className="cr-caption">{count ? '已登记学生中暂无异常' : '当天还没有考勤记录'}</p>}
      </section>
    </>}
    <Dialog open={!!confirm} onOpenChange={open => { if (!open) setConfirm(null) }}>
      <DialogContent className="cr-dialog">
        <DialogHeader>
          <DialogTitle>这名学生已获批请假</DialogTitle>
          <DialogDescription>{confirm?.student.name} 在 {confirm?.date} 有已批准的请假。确认登记为「{confirm?.status}」吗？原请假申请将保留。</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <button className="cr-btn" onClick={() => setConfirm(null)}>取消</button>
          <button className="cr-btn cr-primary" disabled={confirm?.date !== roll.date}
            onClick={() => { if (confirm) roll.mark(confirm.student, confirm.status); setConfirm(null) }}>确认登记</button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  </div>
}

const periods = { week: '按周', month: '按月', all: '累计' }

function Report({ roll }: { roll: Roll }) {
  const { data } = useStore()
  const [period, setPeriod] = useState<keyof typeof periods>('week')
  const [alerts, setAlerts] = useState(false)
  const start = reportStart(roll.date, period)
  const rows = useMemo(() => {
    const byStudent = new Map<string, Map<string, AttStatus>>()
    for (const r of data.attendance) {
      if (r.date < start || r.date > roll.date) continue
      const days = byStudent.get(r.studentId) ?? new Map<string, AttStatus>()
      days.set(r.date, r.status)
      byStudent.set(r.studentId, days)
    }
    return roll.students.map(s => {
      const counts = tally(byStudent.get(s.id)?.values() ?? [])
      return { s, counts, alert: counts.旷课 > 0 || counts.迟到 + counts.早退 >= 2 }
    }).sort((a, b) => (a.counts.rate ?? 101) - (b.counts.rate ?? 101))
  }, [roll.students, data.attendance, roll.date, start])
  const flagged = rows.filter(r => r.alert)
  const shown = alerts ? flagged : rows
  const range = (start ? start + ' 至 ' : '截至 ') + roll.date

  function download() {
    const cells = [
      ['统计区间', '姓名', '学号', '登记天数', ...statuses, '出勤率', '需关注'],
      ...shown.map(({ s, counts, alert }) => [range, s.name, s.studentNo, counts.count,
        ...statuses.map(status => counts[status]), counts.rate === null ? '' : counts.rate + '%', alert ? '是' : '']),
    ]
    const escape = (v: string | number) => '"' + String(v).replace(/^\s*[=+@-]/, "'$&").replaceAll('"', '""') + '"'
    const csv = cells.map(row => row.map(escape).join(',')).join('\r\n')
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' }))
    a.download = '考勤' + periods[period] + (alerts ? '关注名单' : '报表') + '-' + roll.date + '.csv'
    a.click()
    window.setTimeout(() => URL.revokeObjectURL(a.href), 1000)
  }

  return <section className="cr-card cr-report">
    <div className="cr-toolbar">
      <div className="cr-tabs">
        {(Object.keys(periods) as (keyof typeof periods)[]).map(p =>
          <button key={p} aria-pressed={period === p} onClick={() => setPeriod(p)}>{periods[p]}</button>)}
      </div>
      <button className="cr-btn" onClick={download} disabled={!shown.length}><Download size={16} />导出 CSV</button>
    </div>
    <div className="cr-toolbar">
      <span>{range} · 在读 {rows.length} 人</span>
      <label className="cr-line"><input type="checkbox" checked={alerts} onChange={e => setAlerts(e.target.checked)} />仅看需关注的 {flagged.length} 人</label>
    </div>
    <p className="cr-caption">出勤率 =（出勤 + 迟到 + 早退）÷ 已登记天数。旷课至少 1 次，或迟到和早退合计至少 2 次，标记为需关注。</p>
    <p className="cr-slide-note">左右滑动表格，查看各类考勤次数</p>
    <div className="cr-table-wrap" role="region" tabIndex={0} aria-label="学生考勤统计明细">
      <table>
        <thead><tr><th>姓名</th><th>已登记</th><th>出勤率</th>{statuses.map(st => <th key={st}>{st}</th>)}</tr></thead>
        <tbody>
          {shown.map(({ s, counts, alert }) => <tr key={s.id}>
            <th>{s.name}{alert && <Flag size={13} aria-label="需关注" />}</th>
            <td>{counts.count}</td>
            <td>{counts.rate === null ? '—' : counts.rate + '%'}</td>
            {statuses.map(st => <td key={st} data-status={counts[st] ? st : undefined}>{counts[st]}</td>)}
          </tr>)}
        </tbody>
      </table>
    </div>
    {!shown.length && <p className="cr-empty">{alerts ? '当前区间没有需关注的记录' : '暂无在读学生'}</p>}
  </section>
}
