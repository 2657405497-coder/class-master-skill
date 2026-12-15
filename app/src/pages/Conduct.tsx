import { useMemo, useState } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Plus, Trash2 } from 'lucide-react'
import { useStore, uid, today } from '@/lib/store'
import { CONDUCT_CATEGORIES } from '@/lib/data'

export default function Conduct() {
  const { data, setData, studentById } = useStore()
  const [open, setOpen] = useState(false)
  const [kindFilter, setKindFilter] = useState('全部')
  const [form, setForm] = useState({ studentId: '', kind: '加分' as '加分' | '减分', points: 1, category: CONDUCT_CATEGORIES[0], reason: '', date: today() })

  const rank = useMemo(() => {
    const map = new Map<string, number>()
    for (const c of data.conduct) {
      map.set(c.studentId, (map.get(c.studentId) ?? 0) + (c.kind === '加分' ? c.points : -c.points))
    }
    return data.students
      .map((s) => ({ student: s, score: map.get(s.id) ?? 0 }))
      .sort((a, b) => b.score - a.score)
  }, [data.students, data.conduct])

  const records = data.conduct
    .filter((c) => kindFilter === '全部' || c.kind === kindFilter)
    .sort((a, b) => b.date.localeCompare(a.date))

  const submit = () => {
    if (!form.studentId || !form.reason.trim()) return alert('请选择学生并填写事由')
    setData((prev) => ({ ...prev, conduct: [{ id: uid(), ...form }, ...prev.conduct] }))
    setOpen(false)
    setForm({ studentId: '', kind: '加分', points: 1, category: CONDUCT_CATEGORIES[0], reason: '', date: today() })
  }

  const remove = (id: string) => {
    if (!confirm('确定删除该条记录？')) return
    setData((prev) => ({ ...prev, conduct: prev.conduct.filter((c) => c.id !== id) }))
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">德育量化</h1>
          <p className="text-sm text-slate-500 mt-1">基础分 100 分，以下为加减分净值得分排名</p>
        </div>
        <Button onClick={() => setOpen(true)}><Plus className="h-4 w-4 mr-1" />登记加减分</Button>
      </div>

      <div className="grid lg:grid-cols-5 gap-4">
        <Card className="lg:col-span-2">
          <CardHeader className="pb-2"><CardTitle className="text-base">量化积分排名</CardTitle></CardHeader>
          <CardContent className="max-h-[560px] overflow-y-auto">
            <Table>
              <TableHeader>
                <TableRow><TableHead className="w-12">名次</TableHead><TableHead>姓名</TableHead><TableHead className="text-right">净得分</TableHead><TableHead className="text-right">总分</TableHead></TableRow>
              </TableHeader>
              <TableBody>
                {rank.map((r, i) => (
                  <TableRow key={r.student.id}>
                    <TableCell>
                      {i < 3 ? <Badge className="bg-amber-500 hover:bg-amber-500">{i + 1}</Badge> : <span className="text-slate-400">{i + 1}</span>}
                    </TableCell>
                    <TableCell className="font-medium">{r.student.name}</TableCell>
                    <TableCell className={r.score >= 0 ? 'text-right text-emerald-600' : 'text-right text-rose-600'}>
                      {r.score >= 0 ? `+${r.score}` : r.score}
                    </TableCell>
                    <TableCell className="text-right font-medium">{100 + r.score}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        <Card className="lg:col-span-3">
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardTitle className="text-base">加减分明细</CardTitle>
              <div className="flex gap-1">
                {['全部', '加分', '减分'].map((k) => (
                  <Button key={k} size="sm" variant={kindFilter === k ? 'default' : 'outline'} onClick={() => setKindFilter(k)}>{k}</Button>
                ))}
              </div>
            </div>
          </CardHeader>
          <CardContent className="max-h-[560px] overflow-y-auto space-y-2">
            {records.length === 0 && <p className="text-center text-slate-400 text-sm py-8">暂无记录</p>}
            {records.map((c) => (
              <div key={c.id} className="flex items-start gap-3 rounded-md border border-slate-200 p-3 group">
                <Badge variant={c.kind === '加分' ? 'default' : 'destructive'} className={c.kind === '加分' ? 'bg-emerald-500 hover:bg-emerald-500 shrink-0' : 'shrink-0'}>
                  {c.kind}{c.points}分
                </Badge>
                <div className="flex-1 text-sm">
                  <div className="flex items-center gap-2">
                    <span className="font-medium">{studentById(c.studentId)?.name}</span>
                    <span className="text-xs text-slate-400">{c.category} · {c.date}</span>
                  </div>
                  <p className="text-slate-600 mt-0.5">{c.reason}</p>
                </div>
                <Button size="icon" variant="ghost" className="h-7 w-7 text-slate-300 hover:text-rose-500 opacity-0 group-hover:opacity-100" onClick={() => remove(c.id)}>
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>登记加减分</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label className="text-xs text-slate-500">学生</Label>
              <Select value={form.studentId} onValueChange={(v) => setForm({ ...form, studentId: v })}>
                <SelectTrigger><SelectValue placeholder="选择学生" /></SelectTrigger>
                <SelectContent>
                  {data.students.map((s) => <SelectItem key={s.id} value={s.id}>{s.name}（{s.studentNo}）</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs text-slate-500">类型</Label>
                <Select value={form.kind} onValueChange={(v) => setForm({ ...form, kind: v as '加分' | '减分' })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent><SelectItem value="加分">加分</SelectItem><SelectItem value="减分">减分</SelectItem></SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs text-slate-500">分值</Label>
                <Input type="number" min={1} max={20} value={form.points} onChange={(e) => setForm({ ...form, points: Number(e.target.value) })} />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs text-slate-500">日期</Label>
                <Input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs text-slate-500">类别</Label>
              <Select value={form.category} onValueChange={(v) => setForm({ ...form, category: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{CONDUCT_CATEGORIES.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs text-slate-500">事由</Label>
              <Input value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} placeholder="请填写具体事由" />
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
