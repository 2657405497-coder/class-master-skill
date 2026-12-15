import { useMemo, useState } from 'react'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog'
import { Plus, Trash2, CalendarClock } from 'lucide-react'
import { useStore, uid, today } from '@/lib/store'
import type { KeyDate } from '@/lib/data'

const CATS: KeyDate['category'][] = ['教务', '收费', '活动', '安全', '升学', '其他']

export default function KeyDates() {
  const { data, setData } = useStore()
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState({ title: '', date: today(), category: '教务' as KeyDate['category'], note: '' })
  const t = today()

  const list = useMemo(
    () => [...data.keyDates].sort((a, b) => a.date.localeCompare(b.date)),
    [data.keyDates],
  )

  const submit = () => {
    if (!form.title.trim()) return alert('请填写节点名称')
    setData((prev) => ({ ...prev, keyDates: [...prev.keyDates, { id: uid(), ...form }] }))
    setOpen(false)
    setForm({ title: '', date: today(), category: '教务', note: '' })
  }

  const remove = (id: string) => setData((prev) => ({ ...prev, keyDates: prev.keyDates.filter((k) => k.id !== id) }))

  return (
    <div className="space-y-4 max-w-3xl">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">节点提醒</h1>
          <p className="text-sm text-slate-500 mt-1">开学、缴费、考试、家长会、材料上报等关键时间节点</p>
        </div>
        <Button onClick={() => setOpen(true)}><Plus className="h-4 w-4 mr-1" />新增节点</Button>
      </div>

      <div className="space-y-2">
        {list.map((k) => {
          const days = Math.round((new Date(k.date).getTime() - new Date(t).getTime()) / 86400000)
          const state = days < 0 ? 'past' : days <= 7 ? 'urgent' : 'future'
          return (
            <Card key={k.id} className="group">
              <CardContent className="p-4 flex items-center gap-4">
                <div className={`shrink-0 w-14 rounded-md py-1.5 text-center ${state === 'past' ? 'bg-slate-100 text-slate-400' : state === 'urgent' ? 'bg-rose-100 text-rose-600' : 'bg-sky-50 text-sky-600'}`}>
                  <div className="text-lg font-bold leading-none">{days < 0 ? '已过' : days}</div>
                  {days >= 0 && <div className="text-[10px] mt-0.5">天后</div>}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-medium">{k.title}</span>
                    <Badge variant="outline">{k.category}</Badge>
                  </div>
                  <div className="text-xs text-slate-400 mt-1 flex items-center gap-1">
                    <CalendarClock className="h-3 w-3" />{k.date}
                    {k.note && <span className="ml-2 text-slate-500">{k.note}</span>}
                  </div>
                </div>
                {state === 'urgent' && <Badge variant="destructive">临近</Badge>}
                <Button size="icon" variant="ghost" className="h-7 w-7 text-slate-300 hover:text-rose-500 opacity-0 group-hover:opacity-100" onClick={() => remove(k.id)}>
                  <Trash2 className="h-4 w-4" />
                </Button>
              </CardContent>
            </Card>
          )
        })}
        {list.length === 0 && <Card><CardContent className="p-8 text-center text-slate-400 text-sm">暂无节点，点击右上角添加</CardContent></Card>}
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>新增关键节点</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label className="text-xs text-slate-500">节点名称</Label>
              <Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="如 期中考试 / 家长会" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs text-slate-500">日期</Label>
                <Input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs text-slate-500">类别</Label>
                <Select value={form.category} onValueChange={(v) => setForm({ ...form, category: v as KeyDate['category'] })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{CATS.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs text-slate-500">备注（可留空）</Label>
              <Input value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} placeholder="需要提前准备的事项" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>取消</Button>
            <Button onClick={submit}>保存</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

    </div>
  )
}
