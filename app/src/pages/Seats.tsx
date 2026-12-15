import { useMemo, useState } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Copy, Check, Shuffle, Armchair, CalendarRange, Users2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useStore, uid, today } from '@/lib/store'
import { buildProfiles } from '@/lib/comments'
import type { DutyGroup } from '@/lib/data'
import { DUTY_ROLES } from '@/lib/data'

function CopyBtn({ text }: { text: string }) {
  const [ok, setOk] = useState(false)
  return (
    <Button variant="outline" size="sm" onClick={() => {
      navigator.clipboard.writeText(text); setOk(true); setTimeout(() => setOk(false), 1500)
    }}>
      {ok ? <Check className="h-4 w-4 mr-1 text-emerald-500" /> : <Copy className="h-4 w-4 mr-1" />}
      {ok ? '已复制' : '复制'}
    </Button>
  )
}

export default function Seats() {
  const { data, setData, studentById } = useStore()
  const profiles = useMemo(() => buildProfiles(data), [data])

  // ================= 座位表 =================
  const plan = data.seatPlan
  const [rows, setRows] = useState(plan?.rows ?? 6)
  const [cols, setCols] = useState(plan?.cols ?? 8)
  const [swapFirst, setSwapFirst] = useState<number | null>(null)

  /** 自动排座：学业 1-4 / 2-3 配对，需关注学生靠前，纪律风险分散 */
  const autoArrange = () => {
    const ps = [...profiles]
    const ranked = ps.filter((p) => p.avg !== null).sort((a, b) => (a.rank ?? 99) - (b.rank ?? 99))
    const unranked = ps.filter((p) => p.avg === null)
    // 首尾配对：第1名配倒数第1名
    const pairs: string[][] = []
    let i = 0, j = ranked.length - 1
    while (i <= j) {
      if (i === j) pairs.push([ranked[i].student.id])
      else pairs.push([ranked[i].student.id, ranked[j].student.id])
      i++; j--
    }
    for (let k = 0; k < unranked.length; k += 2) {
      pairs.push(unranked.slice(k, k + 2).map((p) => p.student.id))
    }
    // 需关注学生的对子提前
    const focusIds = new Set(ps.filter((p) => p.needFocus).map((p) => p.student.id))
    pairs.sort((a, b) => Number(b.some((id) => focusSet(focusIds, id))) - Number(a.some((id) => focusSet(focusIds, id))))

    const total = rows * cols
    const seats: string[] = Array(total).fill('')
    const pairSize = 2
    let seatIdx = 0
    for (const pair of pairs) {
      // 找下一个能放一整对的座位（同一行内连续 pairSize 个）
      while (seatIdx < total) {
        const col = seatIdx % cols
        if (col + pairSize <= cols && seats.slice(seatIdx, seatIdx + pairSize).every((s) => !s)) break
        seatIdx++
      }
      if (seatIdx >= total) break
      pair.forEach((sid, k) => { seats[seatIdx + k] = sid })
      seatIdx += pairSize
    }
    setData((prev) => ({
      ...prev,
      seatPlan: { rows, cols, seats, createdAt: today(), note: '自动编排：学业互补配对，需关注学生靠前' },
    }))
    setSwapFirst(null)
  }

  const focusSet = (set: Set<string>, id: string) => set.has(id)

  const clickSeat = (idx: number) => {
    if (!plan) return
    if (swapFirst === null) { setSwapFirst(idx); return }
    if (swapFirst === idx) { setSwapFirst(null); return }
    const seats = [...plan.seats]
    ;[seats[swapFirst], seats[idx]] = [seats[idx], seats[swapFirst]]
    setData((prev) => ({ ...prev, seatPlan: prev.seatPlan ? { ...prev.seatPlan, seats } : null }))
    setSwapFirst(null)
  }

  const seatText = useMemo(() => {
    if (!plan) return ''
    const lines: string[] = []
    for (let r = 0; r < plan.rows; r++) {
      const names = []
      for (let c = 0; c < plan.cols; c++) {
        const sid = plan.seats[r * plan.cols + c]
        names.push(sid ? (studentById(sid)?.name ?? '？') : '——')
      }
      lines.push(`第${r + 1}行：${names.join(' | ')}`)
    }
    return `同学们，以下为本阶段新的座位安排，请从明天起按新座位就座。
如有特殊情况，请课后单独和老师说明，不要自行调换座位。

（讲台）
${lines.join('\n')}

备注：本次调座综合考虑学业互补搭配、课堂纪律平衡与重点关注学生照看，先执行一周，再视情况微调。`
  }, [plan, studentById])

  // ================= 值日表（5 人 5 岗：擦黑板1 / 扫地2 / 拖地1 / 倒垃圾1） =================
  const [weeks, setWeeks] = useState(4)

  const genDuty = () => {
    const active = profiles.map((p) => p.student.id)
    const n = DUTY_ROLES.length
    const groups: DutyGroup[] = []
    for (let w = 0; w < weeks; w++) {
      const off = (w * n) % active.length
      const rotated = active.slice(off).concat(active.slice(0, off))
      groups.push({
        id: uid(),
        label: `第${w + 1}周`,
        members: rotated.slice(0, n).map((sid, i) => ({ studentId: sid, role: DUTY_ROLES[i] })),
      })
    }
    setData((prev) => ({ ...prev, dutyGroups: groups }))
  }

  const setMemberRole = (gid: string, idx: number, role: string) =>
    setData((prev) => ({
      ...prev,
      dutyGroups: prev.dutyGroups.map((g) =>
        g.id === gid ? { ...g, members: g.members.map((m, i) => (i === idx ? { ...m, role } : m)) } : g),
    }))

  const dutyText = useMemo(() => {
    if (!data.dutyGroups.length) return ''
    const lines = data.dutyGroups.map((g) => {
      const names = g.members.map((m) => `${studentById(m.studentId)?.name ?? '？'}（${m.role}）`).join('、')
      return `| ${g.label} | ${names} |`
    })
    return `同学们，本阶段值日安排如下，按要求完成。
有特殊情况提前说，不要临时缺岗。

| 周次 | 值日人员（岗位） |
|------|----------|
${lines.join('\n')}

值日要求：擦黑板 1 人、扫地 2 人、拖地 1 人、倒垃圾 1 人。
请假提前说，当天找人替。`
  }, [data.dutyGroups, studentById])

  // ================= 分组 =================
  const [groupCount, setGroupCount] = useState(6)
  const groups = useMemo(() => {
    const ranked = profiles.filter((p) => p.avg !== null).sort((a, b) => (a.rank ?? 99) - (b.rank ?? 99))
    const unranked = profiles.filter((p) => p.avg === null)
    const gs: typeof profiles[] = Array.from({ length: groupCount }, () => [])
    // 蛇形分桶保证各组学业均衡
    ranked.forEach((p, i) => {
      const g = Math.floor(i / groupCount) % 2 === 0 ? i % groupCount : groupCount - 1 - (i % groupCount)
      gs[g].push(p)
    })
    unranked.forEach((p, i) => gs[i % groupCount].push(p))
    return gs
  }, [profiles, groupCount])

  const groupText = groups.map((g, i) =>
    `第${i + 1}组（组长：${g[0]?.student.name ?? '待定'}）：${g.map((p) => p.student.name).join('、')}`,
  ).join('\n')

  return (
    <div className="space-y-4 max-w-5xl">
      <div>
        <h1 className="text-2xl font-bold text-slate-800">座位与值日</h1>
        <p className="text-sm text-slate-500 mt-1">座位编排 · 值日轮值 · 均衡分组</p>
      </div>

      <Tabs defaultValue="seats">
        <TabsList>
          <TabsTrigger value="seats"><Armchair className="h-3.5 w-3.5 mr-1" />座位表</TabsTrigger>
          <TabsTrigger value="duty"><CalendarRange className="h-3.5 w-3.5 mr-1" />值日轮值</TabsTrigger>
          <TabsTrigger value="groups"><Users2 className="h-3.5 w-3.5 mr-1" />分组</TabsTrigger>
        </TabsList>

        {/* ============ 座位表 ============ */}
        <TabsContent value="seats" className="space-y-3">
          <Card><CardContent className="p-4 flex items-end gap-3 flex-wrap">
            <div className="space-y-1.5"><Label className="text-xs text-slate-500">行数</Label>
              <Input type="number" className="w-20" min={2} max={10} value={rows}
                onChange={(e) => setRows(Math.max(2, Math.min(10, Number(e.target.value) || 6)))} /></div>
            <div className="space-y-1.5"><Label className="text-xs text-slate-500">列数</Label>
              <Input type="number" className="w-20" min={4} max={10} value={cols}
                onChange={(e) => setCols(Math.max(4, Math.min(10, Number(e.target.value) || 8)))} /></div>
            <Button onClick={autoArrange}><Shuffle className="h-4 w-4 mr-1" />智能编排</Button>
            {plan && <CopyBtn text={seatText} />}
            {plan && <span className="text-xs text-slate-400 ml-auto">点击两个座位可互换 · 编排于 {plan.createdAt}</span>}
          </CardContent></Card>

          {plan ? (
            <Card><CardContent className="p-4 space-y-2">
              <div className="text-center text-xs text-slate-400 border border-dashed rounded py-1 mb-3">讲 台</div>
              <div className="space-y-1.5" style={{ userSelect: 'none' }}>
                {Array.from({ length: plan.rows }, (_, r) => (
                  <div key={r} className="grid gap-1.5" style={{ gridTemplateColumns: `repeat(${plan.cols}, minmax(0,1fr))` }}>
                    {Array.from({ length: plan.cols }, (_, c) => {
                      const idx = r * plan.cols + c
                      const sid = plan.seats[idx]
                      const st = sid ? studentById(sid) : undefined
                      const focus = sid && data.talks.some((t) => t.studentId === sid && t.mood === '需关注')
                      return (
                        <button key={c} onClick={() => clickSeat(idx)}
                          className={cn(
                            'rounded border px-1 py-2 text-xs truncate transition-colors',
                            swapFirst === idx ? 'border-amber-500 bg-amber-100 ring-2 ring-amber-300'
                              : st ? 'border-slate-200 bg-white hover:border-sky-400'
                                : 'border-dashed border-slate-200 bg-slate-50 text-slate-300',
                            focus && 'border-rose-300 bg-rose-50',
                          )}>
                          {st?.name ?? '空'}
                        </button>
                      )
                    })}
                  </div>
                ))}
              </div>
              <p className="text-xs text-slate-400 pt-2">粉色底 = 需关注学生（已优先安排前排）· {plan.note}</p>
            </CardContent></Card>
          ) : (
            <Card><CardContent className="p-8 text-center text-sm text-slate-400">
              设置行列数后点击「智能编排」，将按学业互补（1-4、2-3 配对）、纪律平衡、重点关注靠前自动生成座位表
            </CardContent></Card>
          )}
        </TabsContent>

        {/* ============ 值日轮值 ============ */}
        <TabsContent value="duty" className="space-y-3">
          <Card><CardContent className="p-4 flex items-end gap-3 flex-wrap">
            <div className="space-y-1.5"><Label className="text-xs text-slate-500">周数</Label>
              <Select value={String(weeks)} onValueChange={(v) => setWeeks(Number(v))}>
                <SelectTrigger className="w-24"><SelectValue /></SelectTrigger>
                <SelectContent>{[4, 8, 12, 16].map((n) => <SelectItem key={n} value={String(n)}>{n} 周</SelectItem>)}</SelectContent>
              </Select></div>
            <Button onClick={genDuty}><Shuffle className="h-4 w-4 mr-1" />生成轮值表</Button>
            {data.dutyGroups.length > 0 && <CopyBtn text={dutyText} />}
            <span className="text-xs text-slate-400 ml-auto">每周 5 人 5 岗：擦黑板 ×1 · 扫地 ×2 · 拖地 ×1 · 倒垃圾 ×1，岗位可单独调整</span>
          </CardContent></Card>

          {data.dutyGroups.length > 0 && (
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {data.dutyGroups.map((g) => (
                <Card key={g.id}><CardHeader className="pb-2"><CardTitle className="text-base">{g.label}</CardTitle></CardHeader>
                  <CardContent className="space-y-1.5">
                    {g.members.map((m, mi) => (
                      <div key={m.studentId} className="flex items-center gap-1.5 text-xs">
                        <span className="font-medium text-slate-700 w-14 truncate">{studentById(m.studentId)?.name ?? '？'}</span>
                        <select
                          className="flex-1 h-6 rounded border border-slate-200 bg-white px-1 text-[11px] text-slate-500"
                          value={m.role}
                          onChange={(e) => setMemberRole(g.id, mi, e.target.value)}
                        >
                          {['擦黑板', '扫地', '拖地', '倒垃圾'].map((r) => <option key={r} value={r}>{r}</option>)}
                        </select>
                      </div>
                    ))}
                  </CardContent></Card>
              ))}
            </div>
          )}
        </TabsContent>

        {/* ============ 分组 ============ */}
        <TabsContent value="groups" className="space-y-3">
          <Card><CardContent className="p-4 flex items-end gap-3 flex-wrap">
            <div className="space-y-1.5"><Label className="text-xs text-slate-500">组数</Label>
              <Select value={String(groupCount)} onValueChange={(v) => setGroupCount(Number(v))}>
                <SelectTrigger className="w-24"><SelectValue /></SelectTrigger>
                <SelectContent>{[4, 5, 6, 7, 8].map((n) => <SelectItem key={n} value={String(n)}>{n} 组</SelectItem>)}</SelectContent>
              </Select></div>
            <CopyBtn text={groupText} />
            <span className="text-xs text-slate-400 ml-auto">蛇形分桶，各组学业水平均衡，默认第 1 名为组长</span>
          </CardContent></Card>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {groups.map((g, i) => (
              <Card key={i}><CardHeader className="pb-2">
                <CardTitle className="text-base">第{i + 1}组 <span className="text-xs font-normal text-slate-400">组长：{g[0]?.student.name ?? '待定'}</span></CardTitle>
              </CardHeader>
                <CardContent className="flex flex-wrap gap-1">
                  {g.map((p) => <Badge key={p.student.id} variant="secondary">{p.student.name}</Badge>)}
                </CardContent></Card>
            ))}
          </div>
        </TabsContent>
      </Tabs>
    </div>
  )
}
