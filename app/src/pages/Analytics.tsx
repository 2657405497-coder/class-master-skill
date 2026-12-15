import { useMemo, useState } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { RadarChart, Radar, PolarGrid, PolarAngleAxis, ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip } from 'recharts'
import { useStore } from '@/lib/store'
import { Link, useSearchParams } from 'react-router'
import { defaultExam, examOptions, gradeView } from '@/lib/gradeView'
import GradeHeat from './GradeHeat'

export default function Analytics() {
  const { data } = useStore()
  const [params,change]=useSearchParams()
  const exam=defaultExam(data.grades,params.get('exam'))
  const setExam=(value:string)=>change({exam:value},{replace:true,preventScrollReset:true})
  const [studentId, setStudentId] = useState('')

  const examGrades = useMemo(() => {
    const roster = new Set(data.students.map(s=>s.id))
    return [...new Map(data.grades.filter(g=>g.exam===exam&&roster.has(g.studentId)).map(g=>[JSON.stringify([g.studentId,g.subject]),g])).values()]
  }, [data.grades, data.students, exam])

  const classReport = useMemo(() => {
    const subjects = [...new Set(examGrades.map(g=>g.subject))]
    return subjects.map((sub) => {
      const gs = examGrades.filter((g) => g.subject === sub)
      const avg = gs.length ? Math.round((gs.reduce((a, b) => a + b.score, 0) / gs.length) * 10) / 10 : 0
      const pass = gs.length ? Math.round((gs.filter((g) => g.score >= 60).length / gs.length) * 100) : 0
      const excellent = gs.length ? Math.round((gs.filter((g) => g.score >= 85).length / gs.length) * 100) : 0
      return { subject: sub, avg, pass, excellent, max: gs.length ? Math.max(...gs.map((g) => g.score)) : 0, min: gs.length ? Math.min(...gs.map((g) => g.score)) : 0 }
    })
  }, [examGrades])

  const layers = useMemo(() => {
    const byStudent = data.students.map((s) => {
      const mine = examGrades.filter((g) => g.studentId === s.id)
      const avg = mine.length ? mine.reduce((a, b) => a + b.score, 0) / mine.length : null
      return { student: s, avg }
    }).filter((x) => x.avg !== null)
    return {
      A: byStudent.filter((x) => x.avg! >= 85),
      B: byStudent.filter((x) => x.avg! >= 70 && x.avg! < 85),
      C: byStudent.filter((x) => x.avg! >= 60 && x.avg! < 70),
      D: byStudent.filter((x) => x.avg! < 60),
    }
  }, [data.students, examGrades])

  const diagnosis = useMemo(() => {
    if (!studentId) return null
    const mine = examGrades.filter((g) => g.studentId === studentId)
    if (!mine.length) return null
    const radar = mine.map((g) => {
      const classAvg = classReport.find((c) => c.subject === g.subject)?.avg ?? 0
      return { subject: g.subject.length > 5 ? g.subject.slice(0, 5) : g.subject, score: g.score, classAvg }
    })
    const sorted = [...mine].sort((a, b) => {
      const da = a.score - (classReport.find((c) => c.subject === a.subject)?.avg ?? 0)
      const db = b.score - (classReport.find((c) => c.subject === b.subject)?.avg ?? 0)
      return da - db
    })
    const weakest = sorted[0]
    const strongest = sorted[sorted.length - 1]
    const avg = Math.round((mine.reduce((a, b) => a + b.score, 0) / mine.length) * 10) / 10
    const weakGap = Math.round(((classReport.find((c) => c.subject === weakest.subject)?.avg ?? 0) - weakest.score) * 10) / 10
    return { radar, weakest, strongest, avg, weakGap }
  }, [studentId, examGrades, classReport])

  const student = data.students.find((s) => s.id === studentId)

  // ===== 全班成绩热力图 =====
  const heat = useMemo(()=>gradeView(data.students,data.grades,exam),[data.students,data.grades,exam])

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">学情分析</h1>
          <p className="text-sm text-slate-500 mt-1">班级整体学情报告 · 个体偏科诊断 · 分层提升建议</p>
        </div>
        <Select value={exam} onValueChange={setExam}>
          <SelectTrigger className="w-56"><SelectValue /></SelectTrigger>
          <SelectContent>{examOptions(data.grades).map((e) => <SelectItem key={e} value={e}>{e}</SelectItem>)}</SelectContent>
        </Select>
      </div>

      <div className="grid lg:grid-cols-2 gap-4">
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-base">班级整体学情（{exam}）</CardTitle></CardHeader>
          <CardContent className="h-64">
            {classReport.length===0?<p className="text-center text-sm text-slate-500 py-10">还没有本次考试的成绩。</p>:<ResponsiveContainer width="100%" height="100%">
              <BarChart data={classReport} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="subject" fontSize={11} stroke="#94a3b8" />
                <YAxis fontSize={12} stroke="#94a3b8" />
                <Tooltip />
                <Bar dataKey="avg" name="平均分" fill="#397a71" radius={[4, 4, 0, 0]} />
                <Bar dataKey="excellent" name="优秀率%" fill="#a78bfa" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-base">分层提升建议</CardTitle></CardHeader>
          <CardContent className="space-y-3 text-sm">
            {([
              { key: 'A', label: 'A 层（≥85 分）', color: 'text-emerald-600', list: layers.A, tip: '以拔尖为目标：尝试拓展学习与学科实践' },
              { key: 'B', label: 'B 层（70–85 分）', color: 'text-sky-600', list: layers.B, tip: '稳中提优：针对弱科查漏补缺，每周安排一次错题复盘' },
              { key: 'C', label: 'C 层（60–70 分）', color: 'text-amber-600', list: layers.C, tip: '保及格冲良好：安排结对帮扶，重点抓课堂听讲与作业完成' },
              { key: 'D', label: 'D 层（<60 分）', color: 'text-rose-600', list: layers.D, tip: '托底转化：逐一谈心找原因，联合家长与任课教师制定补差计划' },
            ] as const).map((l) => (
              <div key={l.key} className="rounded-md border border-slate-200 p-3">
                <div className={`font-medium ${l.color}`}>{l.label} · {l.list.length} 人</div>
                <div className="text-xs text-slate-500 mt-1">{l.tip}</div>
                <div className="flex flex-wrap gap-1 mt-1.5">
                  {l.list.slice(0, 8).map((x) => <Badge key={x.student.id} variant="outline" className="text-[10px]">{x.student.name}</Badge>)}
                  {l.list.length > 8 && <span className="text-xs text-slate-400">等 {l.list.length} 人</span>}
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      {heat.entered?<GradeHeat key={exam} model={heat}/>:<Card><CardContent className="text-sm text-slate-500">
        本次考试暂无成绩。<Link className="text-emerald-700 underline" to={'/grades?exam='+encodeURIComponent(exam)}>导入 Excel 成绩表</Link>
      </CardContent></Card>}

      <Card>
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between flex-wrap gap-3">
            <CardTitle className="text-base">学生个体偏科诊断</CardTitle>
            <Select value={studentId} onValueChange={setStudentId}>
              <SelectTrigger className="w-48"><SelectValue placeholder="选择学生" /></SelectTrigger>
              <SelectContent>
                {data.students.map((s) => <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
        </CardHeader>
        <CardContent>
          {!diagnosis && <p className="text-sm text-slate-400 py-8 text-center">选择学生后自动生成偏科诊断报告</p>}
          {diagnosis && student && (
            <div className="grid lg:grid-cols-2 gap-6 items-center">
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <RadarChart data={diagnosis.radar}>
                    <PolarGrid />
                    <PolarAngleAxis dataKey="subject" fontSize={12} />
                    <Radar name="个人成绩" dataKey="score" stroke="#397a71" fill="#397a71" fillOpacity={0.35} />
                    <Radar name="班级平均" dataKey="classAvg" stroke="#94a3b8" fill="#94a3b8" fillOpacity={0.15} />
                    <Tooltip />
                  </RadarChart>
                </ResponsiveContainer>
              </div>
              <div className="space-y-3 text-sm">
                <p><b>{student.name}</b> 本次{exam}平均分 <b className="text-sky-600">{diagnosis.avg}</b> 分。</p>
                <p>优势科目：<Badge className="bg-emerald-500 hover:bg-emerald-500">{diagnosis.strongest.subject} {diagnosis.strongest.score} 分</Badge></p>
                <p>薄弱科目：<Badge variant="destructive">{diagnosis.weakest.subject} {diagnosis.weakest.score} 分</Badge>
                  {diagnosis.weakGap > 0 && <span className="text-rose-600 ml-2">低于班级平均 {diagnosis.weakGap} 分</span>}
                </p>
                <div className="rounded-md bg-slate-50 p-3 text-slate-600 leading-relaxed">
                  <b>提升建议：</b>
                  {diagnosis.weakGap > 5
                    ? `存在明显偏科。建议与${diagnosis.weakest.subject}任课教师沟通，制定每周补弱计划；发挥${diagnosis.strongest.subject}优势带动学习信心。`
                    : `各科发展较均衡。建议保持现有节奏，重点突破${diagnosis.weakest.subject}的中高档题型，争取整体再上台阶。`}
                </div>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
