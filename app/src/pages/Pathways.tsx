import {studyEvidence} from '@/lib/study'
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
  const { data, period } = useStore()
  const [pathId, setPathId] = useState(PATHWAYS[0].id)
  const [studentId, setStudentId] = useState('')
  const [plan, setPlan] = useState('')

  const path = PATHWAYS.find((p) => p.id === pathId)!

  const [wish, setWish] = useState('')
  const [ability, setAbility] = useState('')
  const [verified, setVerified] = useState('')
  const evidence = studyEvidence(data.grades,studentId)
  function canReplace(){return !plan || confirm('继续会清空下方已生成的方案，是否已保留需要的修改？')}
  const generatePlan = () => {
    const st = data.students.find((s) => s.id === studentId)
    if (!st) return alert('请先选择学生')
    if(!canReplace())return
    setPlan([
      st.name+' · '+period.term+' · 成长沟通稿',
      '共同讨论的路径　'+path.name,
      '一、学生表达的意愿',wish.trim()||'待与学生本人沟通，了解兴趣和顾虑。',
      '二、分次学习记录',...(evidence.length?evidence:['暂未录入成绩。']),
      '各次考试的科目和满分可能不同，请结合原始记录解读。',
      '技能、证书与作品　'+(ability.trim()||'待结合实践表现核实'),
      '三、已核对的条件与来源',verified.trim()||'待查当年正式通知，暂不作资格判断。',
      '还要核对',...path.policy.map(t=>'· '+t),
      '四、参考日程（以当年正式通知为准）',...path.timeline.map(t=>'· '+t),
      '五、共同商定下一步',...path.tips.map(t=>'· '+t),
      '近期目标　____________　复盘日期　____________'
    ].join('\n'))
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
            role="button" tabIndex={0} aria-pressed={pathId===p.id}
            onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();e.currentTarget.click()}}}
            onClick={() => {if(p.id!==pathId&&canReplace()){setPathId(p.id);setVerified('');setPlan('')}}}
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
              <Select value={studentId} onValueChange={v=>{if(v!==studentId&&canReplace()){setStudentId(v);setWish('');setAbility('');setVerified('');setPlan('')}}}>
                <SelectTrigger className="w-48"><SelectValue placeholder="选择学生" /></SelectTrigger>
                <SelectContent>{data.students.map((s) => <SelectItem key={s.id} value={s.id}>{s.name} {s.studentNo}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs text-slate-500">路径（当前选中）</Label>
              <div className="h-9 flex items-center"><Badge>{path.name}</Badge></div>
            </div>
            <Button onClick={generatePlan} className="bg-emerald-600 hover:bg-emerald-700"><Zap className="h-4 w-4 mr-1" />生成方案</Button>
          </div>
          {studentId&&<div className="cm-pane">
            <h3>分次学习记录 · {period.term}</h3>
            {evidence.map(line=><p key={line}>{line}</p>)}
            {!evidence.length&&<p>本学期暂无成绩。仍可根据意愿和实践表现讨论。</p>}
            <div className="grid md:grid-cols-3 gap-3">
             <label>学生意愿<textarea rows={3} value={wish} onChange={e=>{if(canReplace()){setWish(e.target.value);setPlan('')}}} placeholder="学生自己希望尝试的方向"/></label>
             <label>技能、证书与作品<textarea rows={3} value={ability} onChange={e=>{if(canReplace()){setAbility(e.target.value);setPlan('')}}} placeholder="已核实的技能与实践经历"/></label>
             <label>已核对的条件<textarea rows={3} value={verified} onChange={e=>{if(canReplace()){setVerified(e.target.value);setPlan('')}}} placeholder="政策来源、年度及条件"/></label>
            </div>
            <p>录入内容仅用于本页沟通稿，离开前请复制留存。考试均分不用于决定升学方向。</p>
          </div>}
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
