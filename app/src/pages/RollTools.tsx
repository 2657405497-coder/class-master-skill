import { useState } from 'react'
import { CheckCheck, ChevronLeft, ChevronRight, Search, Undo2, X } from 'lucide-react'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { matchesFilter, shiftDay, statuses, type RollFilter } from './rollCore'
import type { Roll } from './useRoll'
import './classroom.css'
export function RollDate({ roll }: { roll: Roll }) {
  const { date, now, changeDate } = roll
  if (roll.cadre) return <span className="cr-caption">{date} · 今日</span>
  return <div className="cr-date">
    <button aria-label="前一天" onClick={() => changeDate(shiftDay(date, -1))}><ChevronLeft size={16} /></button>
    <input type="date" aria-label="考勤日期" max={now} value={date} onChange={e => changeDate(e.target.value)} />
    <button aria-label="后一天" disabled={date === now} onClick={() => changeDate(shiftDay(date, 1))}><ChevronRight size={16} /></button>
    <button disabled={date === now} onClick={() => changeDate(now)}>今天</button>
  </div>
}

export function StudentSearch({ roll }: { roll: Roll }) {
  return <label className="cr-search">
    <Search size={15} aria-hidden />
    <input type="search" aria-label="搜索学生" placeholder={roll.cadre ? '查找学生' : '姓名或学号'}
      value={roll.query} onChange={e => roll.setQuery(e.target.value)} />
    {roll.query && <button aria-label="清空搜索" onClick={() => roll.setQuery('')}><X size={15} /></button>}
  </label>
}

export function StatusFilter({ roll }: { roll: Roll }) {
  return <select className="cr-select" aria-label="筛选考勤" value={roll.filter} onChange={e => roll.setFilter(e.target.value as RollFilter)}>
    {(['全部', '未登记', '异常', ...statuses] as RollFilter[]).map(filter =>
      <option key={filter} value={filter}>{filter} · {roll.students.filter(s => matchesFilter(roll.records.get(s.id), filter)).length} 人</option>)}
  </select>
}

export function Undo({ roll }: { roll: Roll }) {
  return <>
    <span className="cr-notice" role="status">{roll.notice}</span>
    <button type="button" className="cr-btn" onClick={roll.undo} disabled={!roll.canUndo}
      title={roll.canUndo ? '撤销 ' + roll.undoLabel : '没有可撤销的操作'}><Undo2 size={15} />撤销</button>
  </>
}

export function FillRoll({ roll }: { roll: Roll }) {
  const [request, setRequest] = useState<{ids: string[]; date: string} | null>(null)
  const { date, available, pending } = roll
  const skipped = pending.length - available.length
  const unchanged = request && request.date === date && request.ids.length === available.length &&
    available.every(s => request.ids.includes(s.id))
  return <>
    <button className="cr-btn cr-primary" disabled={!available.length}
      title="仅补齐未登记且没有获批请假的学生"
      onClick={() => setRequest({ ids: available.map(s => s.id), date })}>
      <CheckCheck size={16} />{available.length ? '一键签到 · ' + available.length + ' 人' : pending.length ? '剩余学生已请假' : '无待签到学生'}
    </button>
    <Dialog open={!!request} onOpenChange={open => { if (!open) setRequest(null) }}>
      <DialogContent className="cr-dialog">
        <DialogHeader>
          <DialogTitle>确认全班签到</DialogTitle>
          <DialogDescription>{unchanged ? date + ' · 将全班未登记的 ' + available.length + ' 人记为出勤。' : '名单或日期已变化，请关闭后重新核对。'}</DialogDescription>
        </DialogHeader>
        {unchanged && <>
          <p className="cr-explain">保留已有的 {roll.records.size} 条记录{skipped > 0 ? '，跳过 ' + skipped + ' 名已获批请假的学生' : ''}。{roll.query.trim() || roll.filter !== '全部' ? '本次操作包含筛选范围外的学生。' : ''}</p>
          <div className="cr-confirm-names">{available.map(s => <span key={s.id}>{s.name}</span>)}</div>
        </>}
        <DialogFooter>
          <button className="cr-btn" onClick={() => setRequest(null)}>取消</button>
          <button className="cr-btn cr-primary" disabled={!unchanged}
            onClick={() => { if (unchanged) roll.fill(request.ids); setRequest(null) }}>确认登记出勤</button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  </>
}

export function EmptyRoll({ roll }: { roll: Roll }) {
  return <div className="cr-empty">
    {roll.students.length ? '没有符合条件的学生' : '暂无在读学生'}
    {!!roll.students.length && <button onClick={() => { roll.setQuery(''); roll.setFilter('全部') }}>清除筛选</button>}
  </div>
}
