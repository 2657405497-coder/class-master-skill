import { localDate } from '@/lib/calendar'
import { useMemo, useState } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Progress } from '@/components/ui/progress'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Textarea } from '@/components/ui/textarea'
import { Plus, BedDouble, Copy } from 'lucide-react'
import { useStore, uid, today } from '@/lib/store'
import { type Student } from '@/lib/data'

function useDorms(){
  const {data}=useStore()
  return useMemo(()=>[...new Set([...data.students.map(s=>s.dorm),...data.dormChecks.map(s=>s.dorm)].filter(x=>x && x!=='走读' && x!=='待分配'))].sort((a,b)=>a.localeCompare(b,'zh-CN',{numeric:true})),[data.students,data.dormChecks])
}
export default function Dorm() {
  const { data, setData } = useStore()
  const DORMS = useDorms()
  const [open, setOpen] = useState(false)
  const [form, setForm] = useState({ dorm: DORMS[0] ?? '', date: today(), score: 90, issue: '' })

  const membersByDorm = useMemo(() => {
    const m = new Map<string, Student[]>()
    for (const d of DORMS) m.set(d, [])
    for (const s of data.students) {
      if (!m.has(s.dorm)) m.set(s.dorm, [])
      m.get(s.dorm)!.push(s)
    }
    return m
  }, [data.students,DORMS])

  const latestCheck = (dorm: string) =>
    data.dormChecks.filter((c) => c.dorm === dorm).sort((a, b) => b.date.localeCompare(a.date))[0]

  const submit = () => {
    if(!form.date || !Number.isFinite(form.score) || form.score<0 || form.score>100) return alert("请核对检查日期及分数（0 至 100）")
    setData((prev) => ({ ...prev, dormChecks: [{ id: uid(), ...form }, ...prev.dormChecks] }))
    setOpen(false)
    setForm({ dorm: DORMS[0] ?? '', date: today(), score: 90, issue: '' })
  }

  if(!DORMS.length)return <Card><CardContent className="p-6 space-y-3"><h1 className="text-xl font-bold">宿舍管理</h1><p>还没有宿舍。请在学生档案中编辑宿舍号，或导入含「宿舍」列的花名册。</p><a href="/students" className="underline">打开学生档案</a></CardContent></Card>
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">宿舍管理</h1>
          <p className="text-sm text-slate-500 mt-1">内务卫生检查与住宿情况一览</p>
        </div>
        <Button onClick={() => setOpen(true)}><Plus className="h-4 w-4 mr-1" />登记检查</Button>
      </div>

      <Tabs defaultValue="overview">
        <TabsList>
          <TabsTrigger value="overview">宿舍总览</TabsTrigger>
          <TabsTrigger value="ranking">周卫生排名与整改</TabsTrigger>
          <TabsTrigger value="duty">值日表生成</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="space-y-4 mt-4">
      <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
        {DORMS.map((dorm) => {
          const members = membersByDorm.get(dorm) ?? []
          const check = latestCheck(dorm)
          const score = check?.score
          return (
            <Card key={dorm}>
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-base flex items-center gap-2">
                    <BedDouble className="h-4 w-4 text-slate-400" />{dorm}
                  </CardTitle>
                  {score !== undefined && (
                    <Badge variant={score >= 90 ? 'default' : score >= 75 ? 'secondary' : 'destructive'}
                      className={score >= 90 ? 'bg-emerald-500 hover:bg-emerald-500' : ''}>
                      {score} 分
                    </Badge>
                  )}
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                <div>
                  <div className="flex justify-between text-xs text-slate-500 mb-1">
                    <span>最近检查：{check ? check.date : '暂无'}</span>
                    {check?.issue && <span className="text-amber-600">{check.issue}</span>}
                  </div>
                  <Progress value={score ?? 0} className="h-2" />
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {members.map((m) => (
                    <span key={m.id} className="rounded-full bg-slate-100 px-2.5 py-1 text-xs text-slate-600">
                      {m.name}{m.status !== '在读' ? `（${m.status}）` : ''}
                    </span>
                  ))}
                  {members.length === 0 && <span className="text-xs text-slate-400">暂无本班学生</span>}
                </div>
              </CardContent>
            </Card>
          )
        })}
      </div>

      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-base">检查记录</CardTitle></CardHeader>
        <CardContent className="space-y-2">
          {[...data.dormChecks].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 12).map((c) => (
            <div key={c.id} className="flex items-center gap-3 text-sm border-b border-slate-100 pb-2 last:border-0">
              <span className="font-medium w-20">{c.dorm}</span>
              <span className="text-xs text-slate-400 w-24">{c.date}</span>
              <Badge variant={c.score >= 90 ? 'default' : c.score >= 75 ? 'secondary' : 'destructive'} className={c.score >= 90 ? 'bg-emerald-500 hover:bg-emerald-500' : ''}>{c.score} 分</Badge>
              <span className="text-slate-500 text-xs">{c.issue || '整体良好'}</span>
            </div>
          ))}
        </CardContent>
      </Card>
        </TabsContent>

        <TabsContent value="ranking" className="mt-4"><DormRanking /></TabsContent>
        <TabsContent value="duty" className="mt-4"><DutyRoster membersByDorm={membersByDorm} /></TabsContent>
      </Tabs>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>登记宿舍检查</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs text-slate-500">宿舍</Label>
                <Select value={form.dorm} onValueChange={(v) => setForm({ ...form, dorm: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{DORMS.map((d) => <SelectItem key={d} value={d}>{d}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs text-slate-500">日期</Label>
                <Input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs text-slate-500">得分</Label>
                <Input type="number" min={0} max={100} value={form.score} onChange={(e) => setForm({ ...form, score: Number(e.target.value) })} />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs text-slate-500">存在问题（可留空）</Label>
              <Input value={form.issue} onChange={(e) => setForm({ ...form, issue: e.target.value })} placeholder="如：地面有垃圾、被子未叠" />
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

// ============ 周卫生排名与整改清单 ============
function DormRanking() {
  const DORMS = useDorms()
  const { data } = useStore()
  const weekStart = useMemo(() => {
    const d = new Date(); d.setDate(d.getDate() - ((d.getDay()+6)%7))
    return localDate(d)
  }, [])

  const rows = DORMS.map((dorm) => {
    const checks = data.dormChecks.filter((c) => c.dorm === dorm && c.date >= weekStart)
    const avg = checks.length ? Math.round(checks.reduce((s, c) => s + c.score, 0) / checks.length) : null
    const issues = checks.filter((c) => c.issue).map((c) => c.issue)
    return { dorm, avg, issues, count: checks.length }
  }).sort((a, b) => (b.avg ?? 0) - (a.avg ?? 0))

  const rectifications = rows.filter((r) => r.issues.length > 0)

  return (
    <div className="grid lg:grid-cols-2 gap-4">
      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-base">本周卫生排名（{weekStart} 起）</CardTitle></CardHeader>
        <CardContent className="space-y-2">
          {rows.every((r) => r.avg === null) && <p className="text-sm text-slate-400 py-6 text-center">本周暂无检查记录</p>}
          {rows.filter((r) => r.avg !== null).map((r, i) => (
            <div key={r.dorm} className="flex items-center gap-3 rounded-md border border-slate-200 p-3">
              <span className={`w-7 h-7 rounded-full flex items-center justify-center text-sm font-bold ${i === 0 ? 'bg-amber-400 text-white' : i < 3 ? 'bg-slate-200 text-slate-600' : 'bg-slate-100 text-slate-400'}`}>{i + 1}</span>
              <span className="font-medium flex-1">{r.dorm}</span>
              <span className="text-xs text-slate-400">{r.count} 次检查</span>
              <Badge variant={r.avg! >= 90 ? 'default' : r.avg! >= 75 ? 'secondary' : 'destructive'} className={r.avg! >= 90 ? 'bg-emerald-500 hover:bg-emerald-500' : ''}>{r.avg} 分</Badge>
            </div>
          ))}
        </CardContent>
      </Card>
      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-base">整改清单</CardTitle></CardHeader>
        <CardContent className="space-y-2">
          {rectifications.length === 0 && <p className="text-sm text-slate-400 py-6 text-center">本周没有需要整改的问题 🎉</p>}
          {rectifications.map((r) => (
            <div key={r.dorm} className="rounded-md border border-amber-200 bg-amber-50 p-3 text-sm">
              <div className="font-medium text-amber-800">{r.dorm}</div>
              <ul className="mt-1 space-y-0.5 text-amber-700 text-xs">
                {[...new Set(r.issues)].map((iss) => <li key={iss}>· {iss}（限期本周内整改，复查销号）</li>)}
              </ul>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  )
}

// ============ 值日表自动生成 ============
const WEEK_DAYS = ['周一', '周二', '周三', '周四', '周五']

function DutyRoster({ membersByDorm }: { membersByDorm: Map<string, { id: string; name: string }[]> }) {
  const DORMS = useDorms()
  const [dorm, setDorm] = useState(DORMS[0] ?? '')
  const [result, setResult] = useState('')

  const generate = () => {
    const members = membersByDorm.get(dorm) ?? []
    if (members.length === 0) return alert('该宿舍暂无学生，请先在花名册中分配宿舍')
    const lines = [`${dorm} 宿舍值日表（每周轮换）`, '─'.repeat(30)]
    WEEK_DAYS.forEach((day, i) => {
      const m = members[i % members.length]
      lines.push(`${day}：${m.name}（扫地拖地、垃圾清运、桌面整理）`)
    })
    lines.push(`周末大扫除：全员参与（门窗玻璃、阳台、床底卫生死角）`)
    lines.push('', '要求：当日值日生离开宿舍前完成打扫，寝室长检查签字。')
    setResult(lines.join('\n'))
  }

  return (
    <Card>
      <CardContent className="p-4 space-y-4">
        <div className="flex gap-3 items-center flex-wrap">
          <Select value={dorm} onValueChange={setDorm}>
            <SelectTrigger className="w-36"><SelectValue /></SelectTrigger>
            <SelectContent>{DORMS.map((d) => <SelectItem key={d} value={d}>{d}</SelectItem>)}</SelectContent>
          </Select>
          <Button onClick={generate}>生成值日表</Button>
          <span className="text-xs text-slate-400">按宿舍成员自动轮换排班，生成后可直接复制张贴或发群</span>
        </div>
        {result && (
          <div className="space-y-2">
            <Textarea rows={10} value={result} readOnly className="font-mono text-sm" />
            <Button variant="outline" size="sm" onClick={() => { navigator.clipboard.writeText(result); alert('已复制到剪贴板') }}>
              <Copy className="h-4 w-4 mr-1" />复制
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  )
}
