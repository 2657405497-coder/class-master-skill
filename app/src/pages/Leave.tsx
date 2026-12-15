import { useState } from 'react'
import { Link } from 'react-router'
import { toast } from 'sonner'
import { dutyForDate, weekDates } from '@/lib/duty'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Check, X, Plus } from 'lucide-react'
import { useStore, uid, today } from '@/lib/store'
import type { LeaveRequest } from '@/lib/data'

export default function Leave() {
  const { data, setData, studentById } = useStore()
  const [tab, setTab] = useState('待审批')
  const [open, setOpen] = useState(() => new URLSearchParams(location.search).get('new')==='1')
  const [form, setForm] = useState({ studentId: '', type: '事假' as LeaveRequest['type'], start: today(), end: today(), reason: '' })

  const list = data.leaves
    .filter((l) => l.status === tab)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))

  function dutyConflict(l: LeaveRequest){
    return data.dutyGroups.flatMap(g=>g.start?weekDates(g.start):[])
      .filter(day=>day>=l.start&&day<=l.end&&dutyForDate(data.dutyGroups,day)?.some(m=>m.studentId===l.studentId)).sort()
  }
  const decide = (id: string, status: '已批准' | '已驳回') => {
    const leave=data.leaves.find(l=>l.id===id)
    if(leave && status==='已批准'&&dutyConflict(leave).length){
      toast('假期与卫生值日重叠，可在「已批准」中安排替班。')
      setTab('已批准')
    }
    setData((prev) => ({ ...prev, leaves: prev.leaves.map((l) => (l.id === id ? { ...l, status } : l)) }))
  }

  const submit = () => {
    if (!form.studentId || !form.reason.trim()) return alert('请选择学生并填写请假事由')
    if (!form.start || !form.end || form.end<form.start) return alert('请核对请假起止日期')
    if (data.leaves.some(l=>l.studentId===form.studentId&&l.status!=='已驳回'&&l.start<=form.end&&l.end>=form.start)) return alert('该生已有重叠的请假记录，请先核对')
    setData((prev) => ({
      ...prev,
      leaves: [{ id: uid(), ...form, status: '待审批' as const, createdAt: today() }, ...prev.leaves],
    }))
    setOpen(false)
    setForm({ studentId: '', type: '事假', start: today(), end: today(), reason: '' })
  }

  const days = (l: LeaveRequest) => {
    const d = (new Date(l.end).getTime() - new Date(l.start).getTime()) / 86400000 + 1
    return Math.max(1, Math.round(d))
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">请假审批</h1>
          <p className="text-sm text-slate-500 mt-1">待审批 {data.leaves.filter((l) => l.status === '待审批').length} 条</p>
        </div>
        <Button onClick={() => setOpen(true)}><Plus className="h-4 w-4 mr-1" />代录请假</Button>
      </div>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          {['待审批', '已批准', '已驳回', '月度台账'].map((s) => <TabsTrigger key={s} value={s}>{s}</TabsTrigger>)}
        </TabsList>
      </Tabs>

      {tab === '月度台账' ? <LeaveLedger /> : (
      <div className="space-y-3">
        {list.length === 0 && <Card><CardContent className="p-8 text-center text-slate-400 text-sm">暂无「{tab}」的请假申请</CardContent></Card>}
        {list.map((l) => {
          const st = studentById(l.studentId)
          const daysOnDuty=l.status==='已驳回'?[]:dutyConflict(l)
          return (
            <Card key={l.id}>
              <CardContent className="p-4 flex flex-col sm:flex-row items-start gap-4">
                <div className="flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-medium">{st?.name ?? '未知学生'}</span>
                    <span className="text-xs text-slate-400 font-mono">{st?.studentNo}</span>
                    <Badge variant="outline">{l.type}</Badge>
                    <Badge variant={l.status === '待审批' ? 'default' : l.status === '已批准' ? 'secondary' : 'destructive'}>{l.status}</Badge>
                  </div>
                  <p className="text-sm text-slate-600 mt-2">{l.reason}</p>
                  <p className="text-xs text-slate-400 mt-1.5">
                    {l.start} 至 {l.end}（共 {days(l)} 天） · 提交于 {l.createdAt}
                  </p>
                  {daysOnDuty.length>0&&<Link to={'/seats?tab=duty&date='+daysOnDuty[0]} className="mt-2 inline-block text-sm font-semibold text-amber-800">
                    {daysOnDuty[0].slice(5)} 起有 {daysOnDuty.length} 天值日与假期重叠 · {l.status==='已批准'?'安排替班':'查看值日'} →
                  </Link>}
                </div>
                {l.status === '待审批' && (
                  <div className="flex gap-2 shrink-0">
                    <Button size="sm" onClick={() => decide(l.id, '已批准')}><Check className="h-4 w-4 mr-1" />批准</Button>
                    <Button size="sm" variant="outline" className="text-rose-600" onClick={() => decide(l.id, '已驳回')}><X className="h-4 w-4 mr-1" />驳回</Button>
                  </div>
                )}
              </CardContent>
            </Card>
          )
        })}
      </div>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>代录请假申请</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label className="text-xs text-slate-500">学生</Label>
              <Select value={form.studentId} onValueChange={(v) => setForm({ ...form, studentId: v })}>
                <SelectTrigger><SelectValue placeholder="选择学生" /></SelectTrigger>
                <SelectContent>
                  {data.students.filter((s) => s.status === '在读').map((s) => (
                    <SelectItem key={s.id} value={s.id}>{s.name}（{s.studentNo}）</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid sm:grid-cols-3 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs text-slate-500">类型</Label>
                <Select value={form.type} onValueChange={(v) => setForm({ ...form, type: v as LeaveRequest['type'] })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {['事假', '病假', '公假'].map((x) => <SelectItem key={x} value={x}>{x}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs text-slate-500">开始日期</Label>
                <Input type="date" value={form.start} onChange={(e) => setForm({ ...form, start: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs text-slate-500">结束日期</Label>
                <Input type="date" value={form.end} onChange={(e) => setForm({ ...form, end: e.target.value })} />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs text-slate-500">请假事由</Label>
              <Textarea value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} placeholder="请填写具体事由" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>取消</Button>
            <Button onClick={submit}>提交</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

// ============ 月度请假台账 ============
function LeaveLedger() {
  const { data } = useStore()
  const now = new Date()
  const [month, setMonth] = useState(`${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`)

  const [yearNo, monthNo] = month.split('-').map(Number)
  const start = month+'-01'
  const end = month+'-'+new Date(yearNo,monthNo,0).getDate()
  const rows = data.students
    .map((s) => {
      const mine = data.leaves.filter((l) => l.studentId === s.id && l.status === '已批准' && month && l.start<=end && l.end>=start)
      const dayCount = mine.reduce((sum, l) => sum + (Date.parse(l.end<end?l.end:end)-Date.parse(l.start>start?l.start:start))/86400000+1, 0)
      const byType = (t: string) => mine.filter((l) => l.type === t).length
      return { student: s, times: mine.length, days: dayCount, 事假: byType('事假'), 病假: byType('病假'), 公假: byType('公假') }
    })
    .filter((r) => r.times > 0)
    .sort((a, b) => b.days - a.days)

  return (
    <Card>
      <CardContent className="p-4 space-y-4">
        <div className="flex items-center gap-3">
          <Input type="month" value={month} onChange={(e) => setMonth(e.target.value)} className="w-40" />
          <span className="text-sm text-slate-500">{month} 已批准请假台账（跨月按当月天数累计）</span>
        </div>
        {rows.length === 0 ? (
          <p className="text-center text-slate-400 text-sm py-8">本月暂无已批准的请假记录</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>姓名</TableHead><TableHead className="text-center">请假次数</TableHead>
                <TableHead className="text-center">事假</TableHead><TableHead className="text-center">病假</TableHead>
                <TableHead className="text-center">公假</TableHead><TableHead className="text-center">累计天数</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((r) => (
                <TableRow key={r.student.id} className={r.days >= 3 ? 'bg-amber-50' : ''}>
                  <TableCell className="font-medium">{r.student.name}{r.days >= 3 && <span className="text-amber-600 text-xs ml-1">⚠偏多</span>}</TableCell>
                  <TableCell className="text-center">{r.times}</TableCell>
                  <TableCell className="text-center">{r.事假}</TableCell>
                  <TableCell className="text-center">{r.病假}</TableCell>
                  <TableCell className="text-center">{r.公假}</TableCell>
                  <TableCell className="text-center font-medium">{r.days} 天</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  )
}
