import { useMemo } from 'react'
import { Link } from 'react-router'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts'
import {
  Users, CalendarCheck, FileWarning, StarOff, ArrowRight, CalendarClock,
} from 'lucide-react'
import { useStore, today } from '@/lib/store'

export default function Dashboard() {
  const { data, studentById } = useStore()
  const t = today()

  const stats = useMemo(() => {
    const active = data.students.filter((s) => s.status === '在读')
    const todayAtt = data.attendance.filter((a) => a.date === t)
    const present = todayAtt.filter((a) => ['出勤', '迟到', '早退'].includes(a.status)).length
    const attRate = todayAtt.length ? Math.round((present / todayAtt.length) * 100) : null
    const pendingLeaves = data.leaves.filter((l) => l.status === '待审批').length
    const weekAgo = new Date(); weekAgo.setDate(weekAgo.getDate() - 7)
    const weekDeduct = data.conduct
      .filter((c) => c.kind === '减分' && new Date(c.date) >= weekAgo && c.date <= t)
      .reduce((s, c) => s + c.points, 0)
    return { total: data.students.length, active: active.length, attRate, todayCount: todayAtt.length, pendingLeaves, weekDeduct }
  }, [data, t])

  const upcoming = useMemo(
    () =>
      data.keyDates
        .filter((k) => k.date >= t)
        .sort((a, b) => a.date.localeCompare(b.date))
        .slice(0, 4)
        .map((k) => ({ ...k, days: Math.round((new Date(k.date).getTime() - new Date(t).getTime()) / 86400000) })),
    [data.keyDates, t],
  )

  const trend = useMemo(() => {
    const byDate = new Map<string, { date: string; rate: number; present: number; total: number }>()
    for (const a of data.attendance) {
      const e = byDate.get(a.date) ?? { date: a.date, rate: 0, present: 0, total: 0 }
      e.total++
      if (['出勤', '迟到', '早退'].includes(a.status)) e.present++
      byDate.set(a.date, e)
    }
    return [...byDate.values()]
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(-10)
      .map((e) => ({ ...e, rate: Math.round((e.present / e.total) * 100), date: e.date.slice(5) }))
  }, [data.attendance])

  const conductRank = useMemo(() => {
    const map = new Map<string, number>()
    for (const c of data.conduct) {
      map.set(c.studentId, (map.get(c.studentId) ?? 0) + (c.kind === '加分' ? c.points : -c.points))
    }
    return [...map.entries()]
      .map(([id, score]) => ({ student: studentById(id), score }))
      .filter((r) => r.student)
      .sort((a, b) => b.score - a.score)
  }, [data.conduct, studentById])

  const pendingTodos = data.todos.filter((x) => !x.done).sort((a,b)=>a.date.localeCompare(b.date)).slice(0, 5)
  const recentTalks = [...data.talks].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 3)

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-800">数据看板</h1>
        <p className="text-sm text-slate-500 mt-1">{t} · 出勤率以已登记的考勤为准</p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard icon={Users} label="班级学生" value={`${stats.total} 人`} sub={`在读 ${stats.active} 人`} color="bg-blue-500" />
        <StatCard icon={CalendarCheck} label="今日出勤率" value={stats.attRate === null ? '未点名' : `${stats.attRate}%`} sub={stats.todayCount ? `已点名 ${stats.todayCount} 人次` : '前往考勤管理点名'} color="bg-emerald-500" />
        <StatCard icon={FileWarning} label="待审批请假" value={`${stats.pendingLeaves} 条`} sub={stats.pendingLeaves ? '需要尽快处理' : '暂无待办审批'} color="bg-amber-500" />
        <StatCard icon={StarOff} label="近 7 天德育扣分" value={`${stats.weekDeduct} 分`} sub="近7天减分合计" color="bg-rose-500" />
      </div>

      <div className="grid lg:grid-cols-3 gap-4">
        <Card className="lg:col-span-2">
          <CardHeader className="pb-2">
            <CardTitle className="text-base">最近十个点名日的出勤率</CardTitle>
          </CardHeader>
          <CardContent className="h-64">{!trend.length?<div className="h-full flex flex-col items-center justify-center text-sm gap-4 text-slate-500"><CalendarCheck size={30} className="text-emerald-700"/>还没有登记考勤记录<Link className="text-primary" to="/attendance">去点名 →</Link></div>:
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={trend} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="date" fontSize={12} stroke="#94a3b8" />
                <YAxis domain={[0, 100]} fontSize={12} stroke="#94a3b8" />
                <Tooltip formatter={(v) => [`${v}%`, '出勤率']} />
                <Area type="monotone" dataKey="rate" stroke="#197664" fill="#dceee7" strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardTitle className="text-base flex items-center gap-1.5"><CalendarClock className="h-4 w-4" />节点提醒</CardTitle>
              <Link to="/keydates" className="text-xs text-sky-600 flex items-center gap-1 hover:underline">
                全部 <ArrowRight className="h-3 w-3" />
              </Link>
            </div>
          </CardHeader>
          <CardContent className="space-y-2">
            {upcoming.length === 0 && <p className="text-sm text-slate-400 py-6 text-center">近期暂无关键节点</p>}
            {upcoming.map((k) => (
              <div key={k.id} className="flex items-center gap-3 rounded-md border border-slate-200 p-2.5">
                <div className={`shrink-0 rounded-md px-2 py-1 text-center ${k.days <= 7 ? 'bg-rose-100 text-rose-600' : 'bg-slate-100 text-slate-600'}`}>
                  <div className="text-sm font-bold leading-none">{k.days}</div>
                  <div className="text-[10px]">天后</div>
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-medium truncate">{k.title}</div>
                  <div className="text-xs text-slate-400">{k.date}</div>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      <div className="grid lg:grid-cols-2 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardTitle className="text-base">待办事项</CardTitle>
              <Link to="/todo" className="text-xs text-sky-600 flex items-center gap-1 hover:underline">
                全部 <ArrowRight className="h-3 w-3" />
              </Link>
            </div>
          </CardHeader>
          <CardContent className="space-y-2">
            {pendingTodos.length === 0 && <p className="text-sm text-slate-400 py-6 text-center">太棒了，没有未完成事项</p>}
            {pendingTodos.map((todo) => (
              <div key={todo.id} className="flex items-start gap-2 rounded-md border border-slate-200 p-2.5">
                <Badge variant={todo.priority === '高' ? 'destructive' : todo.priority === '中' ? 'default' : 'secondary'} className="shrink-0 mt-0.5">
                  {todo.priority}
                </Badge>
                <div className="text-sm leading-snug">{todo.title}</div>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardTitle className="text-base">最近谈心谈话</CardTitle>
              <Link to="/talks" className="text-xs text-sky-600 flex items-center gap-1 hover:underline">
                全部 <ArrowRight className="h-3 w-3" />
              </Link>
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            {recentTalks.map((tk) => (
              <div key={tk.id} className="rounded-md border border-slate-200 p-3">
                <div className="flex items-center gap-2 text-sm">
                  <span className="font-medium">{studentById(tk.studentId)?.name}</span>
                  <span className="text-slate-400 text-xs">{tk.date}</span>
                  <Badge variant={tk.mood === '需关注' ? 'destructive' : 'secondary'} className="ml-auto">{tk.mood}</Badge>
                </div>
                <p className="text-sm text-slate-600 mt-1.5 line-clamp-2">{tk.topic}：{tk.content}</p>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between">
            <CardTitle className="text-base">德育量化榜</CardTitle>
            <Link to="/conduct" className="text-xs text-sky-600 flex items-center gap-1 hover:underline">
              详情 <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
        </CardHeader>
        <CardContent className="grid grid-cols-2 gap-4">
          <div>
            <p className="text-xs font-medium text-emerald-600 mb-2">表现优异</p>
            {conductRank.slice(0, 4).map((r, i) => (
              <div key={r.student!.id} className="flex justify-between text-sm py-1.5 border-b border-slate-100 last:border-0">
                <span>{i + 1}. {r.student!.name}</span>
                <span className="text-emerald-600 font-medium">+{r.score}</span>
              </div>
            ))}
          </div>
          <div>
            <p className="text-xs font-medium text-rose-600 mb-2">需要关注</p>
            {conductRank.slice(-4).reverse().map((r, i) => (
              <div key={r.student!.id} className="flex justify-between text-sm py-1.5 border-b border-slate-100 last:border-0">
                <span>{i + 1}. {r.student!.name}</span>
                <span className="text-rose-600 font-medium">{r.score}</span>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

function StatCard({ icon: Icon, label, value, sub, color }: { icon: typeof Users; label: string; value: string; sub: string; color: string }) {
  return (
    <Card>
      <CardContent className="p-4 flex flex-col sm:flex-row items-start sm:items-center gap-3">
        <div className={`${color} text-white rounded-lg p-3 shrink-0`}>
          <Icon className="h-5 w-5" />
        </div>
        <div className="min-w-0">
          <div className="text-xs text-slate-500">{label}</div>
          <div className="text-lg font-bold text-slate-800">{value}</div>
          <div className="text-xs text-slate-400 truncate">{sub}</div>
        </div>
      </CardContent>
    </Card>
  )
}
