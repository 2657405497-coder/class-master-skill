import {followId} from '@/lib/studentRecords'
import {Link} from 'react-router'
import { useState } from 'react'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Plus, Trash2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useStore, uid, today } from '@/lib/store'
import type { TodoItem } from '@/lib/data'

export default function Todo() {
  const { data, setData } = useStore()
  const [title, setTitle] = useState('')
  const [date, setDate] = useState(today())
  const [priority, setPriority] = useState<TodoItem['priority']>('中')

  const records=new Map([...data.talks,...data.contacts].map(r=>[followId(r),r]))
  function follow(id:string){
   const record=records.get(id)
   if(!record)return null
   return <div><Link className="cm-link" to={('method' in record?'/parents':'/talks')+'?student='+encodeURIComponent(record.studentId)+'&follow='+encodeURIComponent(record.id)}>查看约定 · 记回访</Link></div>
  }
  const pending = data.todos.filter((t) => !t.done).sort((a, b) => a.date.localeCompare(b.date))
  const done = data.todos.filter((t) => t.done).sort((a, b) => b.date.localeCompare(a.date))

  const add = () => {
    if (!title.trim()) return
    if (!date) return alert('请填写到期日期')
    setData((prev) => ({ ...prev, todos: [{ id: uid(), title: title.trim(), date, done: false, priority }, ...prev.todos] }))
    setTitle('')
  }

  const toggle = (id: string) =>
    setData((prev) => ({ ...prev, todos: prev.todos.map((t) => (t.id === id ? { ...t, done: !t.done } : t)) }))

  const remove = (id: string) =>
    confirm("确定删除这条待办？") && setData((prev) => ({ ...prev, todos: prev.todos.filter((t) => t.id !== id) }))

  const overdue = (t: TodoItem) => !t.done && t.date < today()

  return (
    <div className="space-y-4 max-w-3xl">
      <div>
        <h1 className="text-2xl font-bold text-slate-800">工作日志</h1>
        <p className="text-sm text-slate-500 mt-1">
          待办 {pending.length} 项{pending.some(overdue) && <span className="text-rose-600">，含 {pending.filter(overdue).length} 项已逾期</span>}
          ，已完成 {done.length} 项
        </p>
      </div>

      <Card>
        <CardContent className="p-4 flex gap-2 flex-wrap">
          <Input className="flex-1 min-w-48" placeholder="新增待办事项，如：周五前收齐助学金申请表" value={title}
            onChange={(e) => setTitle(e.target.value)} onKeyDown={(e) => !e.nativeEvent.isComposing && e.key === 'Enter' && add()} />
          <Input type="date" className="w-40" value={date} onChange={(e) => setDate(e.target.value)} />
          <Select value={priority} onValueChange={(v) => setPriority(v as TodoItem['priority'])}>
            <SelectTrigger className="w-24"><SelectValue /></SelectTrigger>
            <SelectContent>
              {(['高', '中', '低'] as const).map((p) => <SelectItem key={p} value={p}>{p}</SelectItem>)}
            </SelectContent>
          </Select>
          <Button onClick={add}><Plus className="h-4 w-4 mr-1" />添加</Button>
        </CardContent>
      </Card>

      <div className="space-y-2">
        {pending.map((t) => (
          <Card key={t.id} className="group">
            <CardContent className="p-3.5 flex items-center gap-3">
              <Checkbox checked={false} onCheckedChange={() => toggle(t.id)} />
              <div className="flex-1">
                <span className="text-sm">{t.title}</span>
                <span className={cn('text-xs ml-2', overdue(t) ? 'text-rose-600' : 'text-slate-400')}>
                  {t.date}{overdue(t) ? ' · 已逾期' : ''}
                </span>
                {follow(t.id)}
              </div>
              <Badge variant={t.priority === '高' ? 'destructive' : t.priority === '中' ? 'default' : 'secondary'}>{t.priority}</Badge>
              <Button size="icon" variant="ghost" className="h-7 w-7 text-slate-300 hover:text-rose-500 opacity-0 group-hover:opacity-100" onClick={() => remove(t.id)}>
                <Trash2 className="h-4 w-4" />
              </Button>
            </CardContent>
          </Card>
        ))}
        {pending.length === 0 && <p className="text-center text-sm text-slate-400 py-6">暂无待办事项</p>}
      </div>

      {data.talks.some(t=>t.reuse?.log)&&<section className="cm-pane"><h2>谈话工作记录</h2>
        {data.talks.filter(t=>t.reuse?.log).sort((a,b)=>b.date.localeCompare(a.date)).map(t=><div key={t.id} className="cm-head">
        <div>{t.date} {data.students.find(s=>s.id===t.studentId)?.name} · {t.summary||'已完成个别谈话'}</div>
        <Link className="cm-link" to={'/talks?student='+encodeURIComponent(t.studentId)}>查看谈话</Link></div>)}
      </section>}
      {done.length > 0 && (
        <div className="space-y-2">
          <h2 className="text-sm font-medium text-slate-500">已完成</h2>
          {done.map((t) => (
            <Card key={t.id} className="group opacity-60">
              <CardContent className="p-3.5 flex items-center gap-3">
                <Checkbox checked onCheckedChange={() => toggle(t.id)} />
                <span className="text-sm line-through flex-1">{t.title}</span>
                <span className="text-xs text-slate-400">{t.date}</span>
                <Button size="icon" variant="ghost" className="h-7 w-7 text-slate-300 hover:text-rose-500 opacity-0 group-hover:opacity-100" onClick={() => remove(t.id)}>
                  <Trash2 className="h-4 w-4" />
                </Button>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
