import { useState } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Compass, Copy, Zap } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useStore } from '@/lib/store'
import { PATHWAYS } from '@/lib/content'

export default function Pathways() {
  const { data } = useStore()
  const [pathId, setPathId] = useState(PATHWAYS[0].id)
  const [studentId, setStudentId] = useState('')
  const [plan, setPlan] = useState('')

  const path = PATHWAYS.find((p) => p.id === pathId)!

  const generatePlan = () => {
    const st = data.students.find((s) => s.id === studentId)
    if (!st) return alert('请先选择学生')
    const grades = data.grades.filter((g) => g.studentId === st.id && g.exam.includes('期末'))
    const avg = grades.length ? Math.round(grades.reduce((a, b) => a + b.score, 0) / grades.length) : null
    const skill = data.grades.find((g) => g.studentId === st.id && g.exam.includes('技能'))
    setPlan(
      `${st.name} 升学/就业个性化规划方案\n` +
      `选定路径：${path.name}\n${'─'.repeat(36)}\n` +
      `一、学生现状\n` +
      `期末已录成绩平均分：${avg ?? '暂无'} 分\n` +
      `技能鉴定成绩：${skill ? `${skill.score} 分（${skill.subject}）` : '暂无'}\n\n` +
      `二、路径适配分析\n适合人群：${path.suitable}\n` +
      (avg !== null
        ? `结合该生成绩水平，${avg >= 80 ? '基础扎实，可冲刺更高层次目标院校' : avg >= 65 ? '基础中等，需针对性补强文化课' : '建议与任课老师商量分阶段学习目标'}。\n\n`
        : '\n') +
      `三、关键时间节点\n${path.timeline.map((t, i) => `${i + 1}. ${t}`).join('\n')}\n\n` +
      `四、班主任建议\n${path.tips.map((t, i) => `${i + 1}. ${t}`).join('\n')}\n\n` +
      `五、本学期行动清单\n1. 与家长沟通确定路径意向\n2. 制定月度学习目标并检查\n3. 每月一次升学主题谈心谈话`,
    )
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold text-slate-800">升学与成长指导</h1>
        <p className="text-sm text-slate-500 mt-1">升学、专业与实践探索。具体条件和日期请核对当地当年正式通知。</p>
      </div>

      <div className="grid lg:grid-cols-3 gap-3">
        {PATHWAYS.map((p) => (
          <Card
            key={p.id}
            onClick={() => setPathId(p.id)}
            className={cn('cursor-pointer transition-all', pathId === p.id ? 'ring-2 ring-amber-400 border-amber-300' : 'hover:shadow-md')}
          >
            <CardHeader className="pb-2">
              <CardTitle className="text-base flex items-center gap-2">
                <Compass className="h-4 w-4 text-amber-500" />{p.name}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-xs text-slate-500">适合：{p.suitable}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-base">{path.name} · 规划参考</CardTitle></CardHeader>
        <CardContent className="grid md:grid-cols-3 gap-6 text-sm">
          <div>
            <h3 className="font-medium text-slate-700 mb-2">待核对事项</h3>
            <ul className="space-y-2 text-slate-600">{path.policy.map((x, i) => <li key={i} className="flex gap-2"><span className="text-amber-500 shrink-0">•</span>{x}</li>)}</ul>
          </div>
          <div>
            <h3 className="font-medium text-slate-700 mb-2">时间线</h3>
            <ul className="space-y-2 text-slate-600">{path.timeline.map((x, i) => <li key={i} className="flex gap-2"><Badge variant="outline" className="shrink-0 h-5">{i + 1}</Badge>{x}</li>)}</ul>
          </div>
          <div>
            <h3 className="font-medium text-slate-700 mb-2">班主任提示</h3>
            <ul className="space-y-2 text-slate-600">{path.tips.map((x, i) => <li key={i} className="flex gap-2"><span className="text-emerald-500 shrink-0">✓</span>{x}</li>)}</ul>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-base">生成学生个性化规划方案</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <div className="flex gap-3 items-end flex-wrap">
            <div className="space-y-1.5">
              <Label className="text-xs text-slate-500">学生</Label>
              <Select value={studentId} onValueChange={setStudentId}>
                <SelectTrigger className="w-48"><SelectValue placeholder="选择学生" /></SelectTrigger>
                <SelectContent>{data.students.map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs text-slate-500">路径（当前选中）</Label>
              <div className="h-9 flex items-center"><Badge>{path.name}</Badge></div>
            </div>
            <Button onClick={generatePlan} className="bg-emerald-600 hover:bg-emerald-700"><Zap className="h-4 w-4 mr-1" />生成方案</Button>
          </div>
          {plan && (
            <>
              <Textarea rows={18} value={plan} onChange={(e) => setPlan(e.target.value)} className="text-sm leading-relaxed" />
              <Button variant="outline" size="sm" onClick={() => { navigator.clipboard.writeText(plan); alert('已复制') }}>
                <Copy className="h-4 w-4 mr-1" />复制方案
              </Button>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
