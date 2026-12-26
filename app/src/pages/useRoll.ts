import {stamp} from '@/lib/leave'
import { useEffect, useMemo, useState } from 'react'
import { useStore, today, uid } from '@/lib/store'
import type { AttStatus, Student } from '@/lib/data'
import { dailyRoll, editRoll, matchesFilter, matchesStudent, validDate, type Change, type RollFilter } from './rollCore'
export function useRoll(initialDate: string | null, cadre = false) {
  const { data, setData } = useStore()
  const [instant,setInstant]=useState(stamp),now=instant.slice(0,10)
  const [picked, setPicked] = useState(initialDate !== now && validDate(initialDate, now) && !cadre ? initialDate : '')
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState<RollFilter>('全部')
  const [history, setHistory] = useState<{ change: Change; date: string }[]>([])
  const [notice, setNotice] = useState('')
  const date = picked || now
  const stats = useMemo(() => dailyRoll(data, date, cadre,instant), [data, date, cadre,instant])
  const visible = stats.students.filter(s => matchesStudent(s, query) && matchesFilter(stats.records.get(s.id), filter))
  const last = history.at(-1)
  const canUndo = last?.date === date && last.change.matches(data, true)

  useEffect(() => {
    const update = () => setInstant(stamp())
    const clock = window.setInterval(update, 30000)
    window.addEventListener('focus', update)
    return () => {
      window.clearInterval(clock)
      window.removeEventListener('focus', update)
    }
  }, [])

  function changeDate(value: string) {
    if (cadre || !validDate(value, now)) return
    setPicked(value === now ? '' : value)
    setNotice('')
    setHistory([])
  }

  function commit(change: Change | null) {
    if (!change) { setNotice('状态没有变化'); return }
    if (cadre && date !== today()) { setNotice('日期已变，请刷新页面后再登记'); return }
    if (!change.matches(data, false)) { setNotice('记录已更新，请重新核对'); return }
    setData(prev => change.write(prev, false))
    setHistory(h => [...h.slice(-19), { change, date }])
    setNotice(change.label)
  }

  function undo() {
    if (!canUndo || !last || (cadre && date !== today())) return
    setData(prev => last.change.write(prev, true))
    setHistory(h => h.slice(0, -1))
    setNotice('已撤销 · ' + last.change.label)
  }

  function mark(s: Student, status: AttStatus | null) {
    if(cadre&&(stats.excused.has(s.id)||['病假','事假'].includes(status||'')||['病假','事假'].includes(stats.records.get(s.id)||''))){setNotice('请到请假页代录，已批假由老师核实。');return}
    commit(editRoll(data, date, new Map([[s.id, status]]), [], s.name + ' · ' + (status ?? '已清除'), uid))
  }

  function fill(ids: string[]) {
    const eligible = new Set(stats.available.map(s => s.id))
    if (!ids.length || ids.some(id => !eligible.has(id))) { setNotice('名单已更新，请核对后重试'); return }
    commit(editRoll(data, date, new Map(ids.map(id => [id, '出勤' as const])), [], '已为 ' + ids.length + ' 人登记出勤', uid))
  }

  return { ...stats, date, now, changeDate, filter, setFilter, query, setQuery, visible, commit, mark, fill, undo, notice,
    canUndo, undoLabel: last?.change.label, cadre }
}

export type Roll = ReturnType<typeof useRoll>
