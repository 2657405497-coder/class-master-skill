import { useMemo, useState } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Checkbox } from '@/components/ui/checkbox'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Plus, Copy, Check, Trash2, BookOpenCheck } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useStore, uid, today } from '@/lib/store'
import { SUBJECTS, type HomeworkTask } from '@/lib/data'

function CopyBtn({ text, label = '复制' }: { text: string; label?: string }) {
  const [ok, setOk] = useState(false)
  return (
    <Button variant="outline" size="sm" onClick={async () => {
      try { await navigator.clipboard.writeText(text) } catch { return alert('请选中预览文字后手动复制。') }
      setOk(true)
      setTimeout(() => setOk(false), 1500)
    }}>
      {ok ? <Check className="h-4 w-4 mr-1 text-emerald-500" /> : <Copy className="h-4 w-4 mr-1" />}
      {ok ? '已复制' : label}
    </Button>
  )
}

// 旧版参考过 class-teacher-skills。分享版分别为家长群、私信和教师记录撰写内容。
// 群消息仅展示预置科目和规范日期。作业标题、备注等自由输入的内容可能带有姓名。
function groupNotice(h: HomeworkTask): string {
  const course = SUBJECTS.includes(h.subject) ? h.subject : ''
  const dated = /^\d{4}-\d{2}-\d{2}$/.test(h.deadline)
  const task = dated ? `截止日期为 ${h.deadline} 的${course}作业` : `本次${course}作业`
  return h.missingIds.length
    ? `各位家长好！请和孩子一起确认${task}是否已经提交。已经交过的无需重复提交。遇到困难可以单独联系我，谢谢！`
    : `各位家长好！关于${task}，如需核对孩子的提交情况，欢迎单独联系我。谢谢大家！`
}

function privateNotice(h: HomeworkTask, student: string): string {
  const due = h.deadline ? `（截止日期为 ${h.deadline}）` : ''
  return `家长您好！收交记录中，${student}的《${h.title}》${due}仍标为未交。方便和孩子核对一下吗？如果已经提交，请告诉我提交方式，我再查一下。若需要帮助，也欢迎和我商量。`
}

function internalNote(h: HomeworkTask, nameOf: (id: string) => string): string {
  return [
    `【教师自用】${h.subject} · ${h.title}`,
    `登记于 ${h.createdAt || '日期待核对'}，${h.deadline ? '截止日期为 ' + h.deadline : '未填截止日期'}。`,
    `未交（${h.missingIds.length} 人） ${h.missingIds.map(nameOf).join('、')}`.trim(),
    `迟交（${h.lateIds.length} 人） ${h.lateIds.map(nameOf).join('、')}`.trim(),
    h.done ? '任务已办结。' : '任务尚未办结。',
    h.note?.trim(),
  ].filter(Boolean).join('\n')
}

export default function Homework() {
  const { data, setData, studentById } = useStore()
  const [title, setTitle] = useState('')
  const [subject, setSubject] = useState(SUBJECTS[0])
  const [deadline, setDeadline] = useState(today())
  const [openId, setOpenId] = useState<string | null>(null)

  const nameOf = (id: string) => studentById(id)?.name ?? '？'
  const tasks = useMemo(() => [...data.homework].sort((a, b) => b.createdAt.localeCompare(a.createdAt)), [data.homework])
  const activeStudents = data.students.filter((s) => s.status === '在读')

  const add = () => {
    if (!title.trim()) return
    setData((prev) => ({
      ...prev,
      homework: [{ id: uid(), title: title.trim(), subject, deadline, missingIds: [], lateIds: [], note: '', done: false, createdAt: today() }, ...prev.homework],
    }))
    setTitle('')
  }

  const cycle = (taskId: string, sid: string) => {
    setData((prev) => ({
      ...prev,
      homework: prev.homework.map((h) => {
        if (h.id !== taskId) return h
        const missing = h.missingIds.includes(sid)
        const late = h.lateIds.includes(sid)
        if (!missing && !late) return { ...h, missingIds: [...h.missingIds, sid] }
        if (missing) return { ...h, missingIds: h.missingIds.filter((x) => x !== sid), lateIds: [...h.lateIds, sid] }
        return { ...h, lateIds: h.lateIds.filter((x) => x !== sid) }
      }),
    }))
  }

  const update = (taskId: string, patch: Partial<HomeworkTask>) =>
    setData((prev) => ({ ...prev, homework: prev.homework.map((h) => (h.id === taskId ? { ...h, ...patch } : h)) }))

  const remove = (taskId: string) =>
    confirm('确定删除这项作业和对应的提交记录？') && setData((prev) => ({ ...prev, homework: prev.homework.filter((h) => h.id !== taskId) }))

  return (
    <div className="space-y-4 max-w-3xl">
      <div>
        <h1 className="text-2xl font-bold text-slate-800">作业催交</h1>
        <p className="text-sm text-slate-500 mt-1">登记作业 → 勾选未交/迟交 → 一键生成群内提醒、一对一私信与内部记录</p>
      </div>

      <Card><CardContent className="p-4 flex gap-2 flex-wrap items-end">
        <div className="space-y-1.5 flex-1 min-w-40"><Label className="text-xs text-slate-500">作业名称</Label>
          <Input placeholder="如：数学练习册 P32-35" value={title} onChange={(e) => setTitle(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && add()} /></div>
        <div className="space-y-1.5"><Label className="text-xs text-slate-500">科目</Label>
          <select className="h-9 rounded-md border border-input bg-background px-3 text-sm" value={subject} onChange={(e) => setSubject(e.target.value)}>
            {SUBJECTS.map((s) => <option key={s} value={s}>{s}</option>)}
          </select></div>
        <div className="space-y-1.5"><Label className="text-xs text-slate-500">截止</Label>
          <Input type="date" className="w-40" value={deadline} onChange={(e) => setDeadline(e.target.value)} /></div>
        <Button onClick={add}><Plus className="h-4 w-4 mr-1" />登记</Button>
      </CardContent></Card>

      {tasks.length === 0 && (
        <Card><CardContent className="p-8 text-center text-sm text-slate-400">
          <BookOpenCheck className="h-8 w-8 mx-auto mb-2 text-slate-300" />暂无作业记录，登记一项开始催交
        </CardContent></Card>
      )}

      {tasks.map((h) => (
        <Card key={h.id} className={cn(h.done && 'opacity-60')}>
          <CardHeader className="pb-2">
            <CardTitle className="text-base flex items-center gap-2 flex-wrap">
              <Checkbox checked={h.done} onCheckedChange={(c) => update(h.id, { done: !!c })} />
              <span className={cn(h.done && 'line-through')}>{h.title}</span>
              <Badge variant="secondary">{h.subject}</Badge>
              <span className="text-xs font-normal text-slate-400">截止 {h.deadline}</span>
              {h.missingIds.length > 0 && <Badge variant="destructive">未交 {h.missingIds.length}</Badge>}
              {h.lateIds.length > 0 && <Badge>迟交 {h.lateIds.length}</Badge>}
              <span className="ml-auto flex gap-1">
                <Button size="sm" variant="ghost" onClick={() => setOpenId(openId === h.id ? null : h.id)}>
                  {openId === h.id ? '收起' : '点名'}
                </Button>
                <Button size="icon" variant="ghost" className="h-7 w-7 text-slate-300 hover:text-rose-500" onClick={() => remove(h.id)}>
                  <Trash2 className="h-4 w-4" />
                </Button>
              </span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {openId === h.id && (
              <div className="border rounded-lg p-3 bg-slate-50">
                <p className="text-xs text-slate-400 mb-2">点击姓名切换：正常 → 未交 → 迟交 → 正常</p>
                <div className="flex flex-wrap gap-1.5">
                  {activeStudents.map((s) => {
                    const st = h.missingIds.includes(s.id) ? 'missing' : h.lateIds.includes(s.id) ? 'late' : 'ok'
                    return (
                      <button key={s.id} onClick={() => cycle(h.id, s.id)}
                        className={cn('rounded-full border px-2.5 py-1 text-xs transition-colors',
                          st === 'missing' ? 'bg-rose-100 border-rose-300 text-rose-700'
                            : st === 'late' ? 'bg-amber-100 border-amber-300 text-amber-700'
                              : 'bg-white border-slate-200 text-slate-600 hover:border-sky-400')}>
                        {s.name}
                      </button>
                    )
                  })}
                </div>
              </div>
            )}
            {(h.missingIds.length > 0 || h.lateIds.length > 0) && (
              <Tabs defaultValue="group">
                <TabsList className="h-8">
                  <TabsTrigger value="group" className="text-xs">群内提醒</TabsTrigger>
                  <TabsTrigger value="one" className="text-xs">一对一私信</TabsTrigger>
                  <TabsTrigger value="note" className="text-xs">内部记录</TabsTrigger>
                </TabsList>
                <TabsContent value="group" className="space-y-2">
                  <pre className="whitespace-pre-wrap text-sm bg-slate-50 rounded-lg p-3 font-sans">{groupNotice(h)}</pre>
                  <p className="text-xs text-slate-500">群通知省略作业标题、姓名和备注。若需补充作业内容，请先确认其中没有个人信息。</p>
                  <CopyBtn text={groupNotice(h)} label="复制群通知" />
                </TabsContent>
                <TabsContent value="one" className="space-y-2">
                  {h.missingIds.map((sid) => {
                    const st = studentById(sid)
                    const text = privateNotice(h, st?.name || '孩子')
                    return (
                      <div key={sid} className="flex items-start gap-2 bg-slate-50 rounded-lg p-3">
                        <pre className="whitespace-pre-wrap text-sm flex-1 font-sans">{text}</pre>
                        <CopyBtn text={text} label={`复制（${st?.name || '请核实学生'}）`} />
                      </div>
                    )
                  })}
                  {h.missingIds.length === 0 && <p className="text-sm text-slate-400">无未交学生</p>}
                </TabsContent>
                <TabsContent value="note" className="space-y-2">
                  <Input placeholder="处理动作备注，如：已群内提醒并电话通知家长" value={h.note}
                    onChange={(e) => update(h.id, { note: e.target.value })} />
                  <pre className="whitespace-pre-wrap text-sm bg-slate-50 rounded-lg p-3 font-sans">{internalNote(h, nameOf)}</pre>
                  <CopyBtn text={internalNote(h, nameOf)} label="复制内部记录" />
                </TabsContent>
              </Tabs>
            )}
          </CardContent>
        </Card>
      ))}
    </div>
  )
}
