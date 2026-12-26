import {reviewScope} from '@/lib/study'
import { exportWord } from '@/lib/word'
import { localDate } from '@/lib/calendar'
import { useMemo, useState } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Textarea } from '@/components/ui/textarea'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Copy, Download, Zap, Trophy } from 'lucide-react'
import { useStore } from '@/lib/store'
import { CLASS_NAME } from '@/lib/data'

function csvRow(values:(string|number)[]) {
  return values.map(value=>{
    const text=String(value??'')
    return '"'+(typeof value==='string'&&/^\s*[=+@-]/.test(text)?"'":"")+text.replaceAll('"','""')+'"'
  }).join(',')
}
export default function Review() {
  const {data:source,period} = useStore()
  const finals=Array.from(new Set(source.grades.map(g=>g.exam)))
  const probable=finals.filter(x=>x.includes('期末'))
  const [chosen,choose]=useState<string|null>(null)
  const exam=chosen??(probable.length===1?probable[0]:'')
  const [from,start]=useState(''), [to,end]=useState('')
  const data=useMemo(()=>reviewScope(source,exam,from,to),[source,exam,from,to])
  const range=from||to?(from||'学期初')+' 至 '+(to||'学期末'):'全学期'
  const [summary, setSummary] = useState('')

  // ===== 学期数据汇总 =====
  const stats = useMemo(() => {
    const active = data.students.filter((s) => s.status === '在读')
    const att = data.attendance
    const present = att.filter((a) => ['出勤', '迟到', '早退'].includes(a.status)).length
    const attRate = att.length ? Math.round((present / att.length) * 1000) / 10 : 0
    const absent = att.filter((a) => a.status === '旷课').length
    const approvedLeaves = data.leaves.filter((l) => l.status === '已批准').length
    const finalGrades = data.grades
    const avgScore = finalGrades.length ? Math.round((finalGrades.reduce((a, b) => a + b.score, 0) / finalGrades.length) * 10) / 10 : 0
    const passRate = finalGrades.length ? Math.round((finalGrades.filter((g) => g.score >= 60).length / finalGrades.length) * 100) : 0
    return { active: active.length, total: data.students.length, attRate, absent, approvedLeaves, avgScore, passRate, talks: data.talks.length, contacts: data.contacts.length, conduct: data.conduct.length }
  }, [data])

  // ===== 操行评定 =====
  const conductTable = useMemo(() =>
    data.students.map((s) => {
      const net = data.conduct.filter((c) => c.studentId === s.id).reduce((sum, c) => sum + (c.kind === '加分' ? c.points : -c.points), 0)
      const total = 100 + net
      return { student: s, net, total, level: total >= 110 ? '优秀' : total >= 95 ? '良好' : total >= 80 ? '合格' : '不合格' }
    }).sort((a, b) => b.total - a.total),
    [data])

  // ===== 评优推荐（操行 50% + 出勤 30% + 成绩 20% 综合分） =====
  const recommendations = useMemo(() => {
    const finalGrades = data.grades
    const subjects=new Set(finalGrades.map(g=>g.subject))
    return data.students
      .filter(s=>s.status==='在读' && subjects.size>0 && data.attendance.some(a=>a.studentId===s.id) && new Set(finalGrades.filter(g=>g.studentId===s.id).map(g=>g.subject)).size===subjects.size)
      .map((s) => {
        const net = data.conduct.filter((c) => c.studentId === s.id).reduce((sum, c) => sum + (c.kind === '加分' ? c.points : -c.points), 0)
        const att = data.attendance.filter((a) => a.studentId === s.id)
        const attRate = att.filter((a) => ['出勤', '迟到', '早退'].includes(a.status)).length / att.length
        const absent = att.filter((a) => a.status === '旷课').length
        const grades = finalGrades.filter((g) => g.studentId === s.id)
        const avg = grades.reduce((a, b) => a + b.score, 0) / grades.length
        const score = Math.round(((100 + net) * 0.5 + attRate * 100 * 0.3 + avg * 0.2) * 10) / 10
        return { student: s, score, absent, conductTotal: 100 + net }
      })
      .sort((a, b) => b.score - a.score)
  }, [data])

  const genSummary = () => {
    setSummary(
      `班主任学期工作总结\n（${period.term} · ${range}）\n班级：${data.classInfo?.className ?? CLASS_NAME}\n${'─'.repeat(40)}\n\n` +
      `一、班级基本情况\n本班共有学生 ${stats.total} 人，在读 ${stats.active} 人。以下统计取自当前工作台的存档记录。\n\n` +
      `二、常规管理成效\n1. 考勤管理：${data.attendance.length?'累计登记 '+data.attendance.length+' 人次，出勤率 '+stats.attRate+'%，旷课 '+stats.absent+' 人次。':'暂无考勤记录。'}\n` +
      `2. 请假管理：规范请假审批流程，本学期批准请假 ${stats.approvedLeaves} 人次，全部登记入账。\n` +
      `3. 德育量化：累计登记奖惩记录 ${stats.conduct} 条，操行评定优秀 ${conductTable.filter((c) => c.level === '优秀').length} 人、不合格 ${conductTable.filter((c) => c.level === '不合格').length} 人。\n\n` +
      `三、学业与技能培养\n${data.grades.length>0?exam+' 已录科目平均分 '+stats.avgScore+' 分，及格率 '+stats.passRate+'%。':'未选考试或暂无成绩记录。'}\n\n` +
      `四、德育与家校工作\n本学期开展谈心谈话 ${stats.talks} 人次，家校联系 ${stats.contacts} 人次。\n\n` +
      `五、存在不足与改进方向\n1. 结合成绩与谈话记录，梳理需要补充学习支持的学生。\n2. 结合宿舍检查记录，完善值日轮换安排。\n3. 升学规划指导需前置，帮助学生尽早明确职教高考、单招或就业方向。\n\n` +
      `班主任签名：____________\n${localDate()}`,
    )
  }

  const copy = (text: string) => { navigator.clipboard.writeText(text); alert('已复制到剪贴板') }
  const downloadCsv = (name: string, head: string, rows: string[]) => {
    const blob = new Blob(['﻿' + [head, ...rows].join('\n')], { type: 'text/csv;charset=utf-8' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = [data.classInfo.className,period.term,name,localDate()].join('_').replace(/[\\/:*?"<>|]/g,'-')+'.csv'
    a.click()
    URL.revokeObjectURL(a.href)
  }

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold text-slate-800">数据统计与期末复盘</h1>
        <p className="text-sm text-slate-500 mt-1">按班级与学期汇总。旧数据可用日期范围筛选，考试单独选择。</p>
      </div>

      <section className="cm-pane">
        <h2>{data.classInfo.className} · {period.term}</h2>
        <div className="grid sm:grid-cols-3 gap-3">
          <label>起始日期<input type="date" value={from} max={to||undefined} onChange={e=>{const v=e.target.value;if(v&&to&&v>to)return alert('起始日期须早于或等于截止日期');start(v);setSummary('')}}/></label>
          <label>截止日期<input type="date" value={to} min={from||undefined} onChange={e=>{const v=e.target.value;if(v&&from&&v<from)return alert('截止日期须晚于或等于起始日期');end(v);setSummary('')}}/></label>
          <label>本次复盘的考试<select value={exam} onChange={e=>{choose(e.target.value);setSummary('')}}><option value="">{probable.length>1?'有多场期末考试，请选择':'暂不统计成绩'}</option>{finals.map(x=><option key={x}>{x}</option>)}</select></label>
        </div>
        <p>日期筛选考勤、操行、谈话、家校记录及相交的假期。成绩只取选中的一场，按已录科目计算均分，60 分为及格参考线。</p>
      </section>
      <Tabs defaultValue="summary">
        <TabsList>
          <TabsTrigger value="summary">学期工作总结</TabsTrigger>
          <TabsTrigger value="conduct">操行评定表</TabsTrigger>
          <TabsTrigger value="honor">评优推荐名单</TabsTrigger>
        </TabsList>

        <TabsContent value="summary" className="mt-4 space-y-3">
          <Card>
            <CardContent className="p-4 space-y-3">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-2 text-center text-sm">
                <div className="rounded-lg bg-slate-50 p-3"><div className="text-lg font-bold">{data.attendance.length?stats.attRate+'%':'—'}</div><div className="text-xs text-slate-400">学期出勤率</div></div>
                <div className="rounded-lg bg-slate-50 p-3"><div className="text-lg font-bold">{data.grades.length>0?stats.avgScore:'—'}</div><div className="text-xs text-slate-400">期末平均分</div></div>
                <div className="rounded-lg bg-slate-50 p-3"><div className="text-lg font-bold">{stats.talks}</div><div className="text-xs text-slate-400">谈心谈话次数</div></div>
                <div className="rounded-lg bg-slate-50 p-3"><div className="text-lg font-bold">{stats.contacts}</div><div className="text-xs text-slate-400">家校联系次数</div></div>
              </div>
              <Button onClick={genSummary} className="bg-emerald-600 hover:bg-emerald-700"><Zap className="h-4 w-4 mr-1" />一键生成学期工作总结</Button>
              {summary && (
                <>
                  <Textarea rows={22} value={summary} onChange={(e) => setSummary(e.target.value)} className="text-sm leading-relaxed" />
                  <div className="flex gap-2 flex-wrap"><Button size="sm" onClick={()=>exportWord(summary,"班主任学期总结")}><Download/>导出 Word</Button><Button variant="outline" size="sm" onClick={() => copy(summary)}><Copy className="h-4 w-4 mr-1" />复制</Button></div>
                </>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="conduct" className="mt-4">
          <Card>
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <CardTitle className="text-base">学生学期操行成绩登记表</CardTitle>
                <Button size="sm" variant="outline" onClick={() => downloadCsv('操行评定表', '姓名,学号,加减分净值,操行总分,等级',
                  conductTable.map((c) => csvRow([c.student.name,c.student.studentNo,c.net,c.total,c.level])))}>
                  <Download className="h-4 w-4 mr-1" />导出 CSV
                </Button>
              </div>
            </CardHeader>
            <CardContent className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow><TableHead>姓名</TableHead><TableHead>学号</TableHead><TableHead className="text-center">加减分净值</TableHead><TableHead className="text-center">操行总分</TableHead><TableHead className="text-center">等级</TableHead></TableRow>
                </TableHeader>
                <TableBody>
                  {conductTable.map((c) => (
                    <TableRow key={c.student.id}>
                      <TableCell className="font-medium">{c.student.name}</TableCell>
                      <TableCell className="font-mono text-xs">{c.student.studentNo}</TableCell>
                      <TableCell className={c.net >= 0 ? 'text-center text-emerald-600' : 'text-center text-rose-600'}>{c.net >= 0 ? `+${c.net}` : c.net}</TableCell>
                      <TableCell className="text-center font-medium">{c.total}</TableCell>
                      <TableCell className="text-center">
                        <Badge variant={c.level === '优秀' ? 'default' : c.level === '不合格' ? 'destructive' : 'secondary'} className={c.level === '优秀' ? 'bg-emerald-500 hover:bg-emerald-500' : ''}>{c.level}</Badge>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="honor" className="mt-4">
          <Card>
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <CardTitle className="text-base">评优推荐名单（操行 50% + 出勤 30% + 成绩 20%）</CardTitle>
                <Button size="sm" variant="outline" disabled={!recommendations.length} onClick={() => downloadCsv('评优推荐名单', '名次,姓名,学号,综合分',
                  recommendations.slice(0, 5).map((r, i) => csvRow([i+1,r.student.name,r.student.studentNo,r.score])))}>
                  <Download className="h-4 w-4 mr-1" />导出 CSV
                </Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-2">
              {!recommendations.length&&<p className="text-sm py-5 text-slate-500">暂无足够的考勤和所选考试成绩记录，无法生成推荐名单。</p>}
              {recommendations.slice(0, 8).map((r, i) => (
                <div key={r.student.id} className="flex items-center gap-3 rounded-md border border-slate-200 p-3">
                  {i < 5 ? <Trophy className={`h-5 w-5 ${i === 0 ? 'text-amber-500' : 'text-slate-400'}`} /> : <span className="w-5 text-center text-xs text-slate-400">{i + 1}</span>}
                  <span className="font-medium flex-1">{r.student.name}</span>
                  <span className="text-xs text-slate-400">操行 {r.conductTotal} 分</span>
                  {r.absent > 0 && <Badge variant="destructive" className="text-[10px]">旷课 {r.absent} 次</Badge>}
                  <Badge variant={i < 5 ? 'default' : 'secondary'} className={i < 5 ? 'bg-amber-500 hover:bg-amber-500' : ''}>综合 {r.score}</Badge>
                </div>
              ))}
              <p className="text-xs text-slate-400 pt-1">仅列出有考勤记录且本次已录入的考试科目全部齐全的在读学生。综合分仅供人工复核，评优以学校办法为准。</p>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}
