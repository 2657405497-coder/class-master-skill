import { useState } from 'react'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { ShieldAlert, Copy, Plus, CheckCircle2, ClipboardCheck } from 'lucide-react'
import { useStore, uid, today } from '@/lib/store'
import { SOPS, type SOP } from '@/lib/content'
import type { SafetyCheck } from '@/lib/data'

const CHECK_AREAS = ['教室', '男生宿舍', '女生宿舍', '实训车间', '食堂周边', '校园公共区域']
const CHECK_ITEMS = [
  '消防器材完好有效，通道无堵塞', '无私拉乱接电线、违规使用大功率电器', '实训设备安全防护装置正常',
  '门窗、床柜等无松动破损', '无管制刀具等危险物品', '疏散指示标志与应急照明正常',
]

export default function Safety() {
  const { data, setData } = useStore()
  const [sop, setSop] = useState<SOP | null>(null)
  const [addOpen, setAddOpen] = useState(false)
  const [checklist, setChecklist] = useState('')
  const [form, setForm] = useState({ area: CHECK_AREAS[0], date: today(), result: '合格' as SafetyCheck['result'], issue: '', deadline: '' })

  const addCheck = () => {
    if (form.result === '需整改' && (!form.issue.trim() || !form.deadline)) return alert('需整改时请填写问题描述与整改期限')
    setData((prev) => ({ ...prev, safetyChecks: [{ id: uid(), ...form, rectified: false }, ...prev.safetyChecks] }))
    setAddOpen(false)
    setForm({ area: CHECK_AREAS[0], date: today(), result: '合格', issue: '', deadline: '' })
  }

  const rectify = (id: string) =>
    setData((prev) => ({ ...prev, safetyChecks: prev.safetyChecks.map((c) => (c.id === id ? { ...c, rectified: true } : c)) }))

  const remove = (id: string) => {
    if (!confirm('确定删除该条排查记录？')) return
    setData((prev) => ({ ...prev, safetyChecks: prev.safetyChecks.filter((c) => c.id !== id) }))
  }

  const genChecklist = () => {
    setChecklist(
      `班级安全隐患排查清单（${today()}）\n${'─'.repeat(36)}\n` +
      CHECK_AREAS.map((area) => `\n【${area}】\n${CHECK_ITEMS.map((it) => `□ ${it}`).join('\n')}`).join('\n') +
      '\n\n排查人：__________  复查人：__________\n发现问题请在「排查台账」中登记并限期整改。',
    )
  }

  const pending = data.safetyChecks.filter((c) => c.result === '需整改' && !c.rectified)

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold text-slate-800">安全与应急处置中心</h1>
        <p className="text-sm text-slate-500 mt-1">
          突发事件标准流程 · 安全排查台账
          {pending.length > 0 && <span className="text-rose-600 font-medium">（{pending.length} 项隐患待整改）</span>}
        </p>
      </div>

      <Tabs defaultValue="sop">
        <TabsList>
          <TabsTrigger value="sop">应急处置流程</TabsTrigger>
          <TabsTrigger value="ledger">排查台账</TabsTrigger>
          <TabsTrigger value="checklist">排查清单生成</TabsTrigger>
        </TabsList>

        <TabsContent value="sop" className="mt-4">
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {SOPS.map((s) => (
              <Card key={s.id} className="hover:shadow-md transition-shadow cursor-pointer" onClick={() => setSop(s)}>
                <CardContent className="p-4 flex items-start gap-3">
                  <div className="rounded-lg bg-rose-100 text-rose-600 p-2.5 shrink-0"><ShieldAlert className="h-4 w-4" /></div>
                  <div>
                    <div className="font-medium text-sm">{s.scenario}</div>
                    <p className="text-xs text-slate-400 mt-1">{s.steps.length} 步标准流程 · 含上报与家长沟通话术</p>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>

        <TabsContent value="ledger" className="mt-4 space-y-3">
          <div className="flex justify-end">
            <Button onClick={() => setAddOpen(true)}><Plus className="h-4 w-4 mr-1" />登记排查</Button>
          </div>
          <div className="space-y-2">
            {data.safetyChecks.length === 0 && <Card><CardContent className="p-8 text-center text-slate-400 text-sm">暂无排查记录</CardContent></Card>}
            {[...data.safetyChecks].sort((a, b) => b.date.localeCompare(a.date)).map((c) => (
              <Card key={c.id}>
                <CardContent className="p-4 flex items-center gap-3 flex-wrap">
                  <Badge variant={c.result === '合格' ? 'default' : 'destructive'} className={c.result === '合格' ? 'bg-emerald-500 hover:bg-emerald-500' : ''}>{c.result}</Badge>
                  <div className="flex-1 min-w-48">
                    <span className="font-medium text-sm">{c.area}</span>
                    <span className="text-xs text-slate-400 ml-2">{c.date}</span>
                    {c.issue && <p className="text-sm text-slate-600 mt-0.5">{c.issue}｜整改期限：{c.deadline}</p>}
                  </div>
                  {c.result === '需整改' && !c.rectified && (
                    <Button size="sm" variant="outline" className="text-emerald-600" onClick={() => rectify(c.id)}>
                      <CheckCircle2 className="h-4 w-4 mr-1" />标记已整改
                    </Button>
                  )}
                  {c.rectified && <Badge variant="secondary">已整改销号</Badge>}
                  <Button size="sm" variant="ghost" className="text-slate-300 hover:text-rose-500" onClick={() => remove(c.id)}>删除</Button>
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>

        <TabsContent value="checklist" className="mt-4">
          <Card>
            <CardContent className="p-4 space-y-3">
              <div className="flex items-center gap-3 flex-wrap">
                <Button onClick={genChecklist}><ClipboardCheck className="h-4 w-4 mr-1" />生成今日排查清单</Button>
                <span className="text-xs text-slate-400">覆盖 {CHECK_AREAS.length} 个区域 × {CHECK_ITEMS.length} 项检查内容，打印或发群使用</span>
              </div>
              {checklist && (
                <>
                  <Textarea rows={16} value={checklist} readOnly className="font-mono text-sm" />
                  <Button variant="outline" size="sm" onClick={() => { navigator.clipboard.writeText(checklist); alert('已复制') }}>
                    <Copy className="h-4 w-4 mr-1" />复制
                  </Button>
                </>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* SOP 详情 */}
      <Dialog open={!!sop} onOpenChange={() => setSop(null)}>
        <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
          {sop && (
            <>
              <DialogHeader><DialogTitle>应急处置 · {sop.scenario}</DialogTitle></DialogHeader>
              <div className="space-y-4 text-sm">
                <section>
                  <h3 className="font-medium text-slate-700 mb-1.5">处理流程</h3>
                  <ol className="space-y-1.5">
                    {sop.steps.map((s, i) => (
                      <li key={i} className="flex gap-2">
                        <span className="shrink-0 w-5 h-5 rounded-full bg-rose-100 text-rose-600 text-xs flex items-center justify-center font-bold">{i + 1}</span>
                        <span className="text-slate-600">{s}</span>
                      </li>
                    ))}
                  </ol>
                </section>
                <section>
                  <h3 className="font-medium text-slate-700 mb-1.5">上报规范话术</h3>
                  <div className="rounded bg-slate-50 p-3 text-slate-600 leading-relaxed">{sop.reportScript}</div>
                  <Button size="sm" variant="outline" className="mt-2" onClick={() => { navigator.clipboard.writeText(sop.reportScript); alert('已复制') }}>
                    <Copy className="h-3.5 w-3.5 mr-1" />复制上报话术
                  </Button>
                </section>
                <section>
                  <h3 className="font-medium text-slate-700 mb-1.5">家长沟通方案</h3>
                  <div className="rounded bg-sky-50 p-3 text-slate-600 leading-relaxed">{sop.parentScript}</div>
                  <Button size="sm" variant="outline" className="mt-2" onClick={() => { navigator.clipboard.writeText(sop.parentScript); alert('已复制') }}>
                    <Copy className="h-3.5 w-3.5 mr-1" />复制家长话术
                  </Button>
                </section>
              </div>
              <DialogFooter />
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* 登记排查 */}
      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>登记安全排查</DialogTitle></DialogHeader>
          <div className="space-y-3">
            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-1.5">
                <Label className="text-xs text-slate-500">区域</Label>
                <Select value={form.area} onValueChange={(v) => setForm({ ...form, area: v })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{CHECK_AREAS.map((a) => <SelectItem key={a} value={a}>{a}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs text-slate-500">日期</Label>
                <Input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs text-slate-500">结果</Label>
                <Select value={form.result} onValueChange={(v) => setForm({ ...form, result: v as SafetyCheck['result'] })}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent><SelectItem value="合格">合格</SelectItem><SelectItem value="需整改">需整改</SelectItem></SelectContent>
                </Select>
              </div>
            </div>
            {form.result === '需整改' && (
              <>
                <div className="space-y-1.5">
                  <Label className="text-xs text-slate-500">问题描述</Label>
                  <Textarea value={form.issue} onChange={(e) => setForm({ ...form, issue: e.target.value })} placeholder="发现的安全隐患" />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs text-slate-500">整改期限</Label>
                  <Input type="date" value={form.deadline} onChange={(e) => setForm({ ...form, deadline: e.target.value })} />
                </div>
              </>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setAddOpen(false)}>取消</Button>
            <Button onClick={addCheck}>保存</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
