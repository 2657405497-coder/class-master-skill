import {reportLines} from '@/lib/reuse'
import { exportWord } from '@/lib/word'
import { localDate } from '@/lib/calendar'
import { useMemo, useState } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Copy, Check, FileText, Printer, Download } from 'lucide-react'
import { useStore, today } from '@/lib/store'
import type { AppData } from '@/lib/data'

// 旧版周报曾参考 class-teacher-skills。分享版从日期范围内的登记数独立生成摘要。
function report(data: AppData, title: string, from: string, to: string, extra = ''): string {
  const includes = (value: string) => {
    const day = value?.slice(0, 10)
    return !!day && day >= from && day <= to
  }
  const rows = data.attendance.filter(record => includes(record.date))
  const count = (status: string) => rows.filter(record => record.status === status).length
  const present = count('出勤') + count('迟到') + count('早退')
  const work = data.homework.filter(task => includes(task.createdAt))
  const missing = work.reduce((total, task) => total + task.missingIds.length, 0)
  const late = work.reduce((total, task) => total + task.lateIds.length, 0)
  const conduct = data.conduct.filter(item => includes(item.date))
  const additions = conduct.filter(item => item.kind === '加分').length
  const deductions = conduct.filter(item => item.kind === '减分').length
  const contactCount = data.contacts.filter(item => includes(item.date)).length
  const talkCount = data.talks.filter(item => includes(item.date)).length
  const leaves = data.leaves.filter(item => includes(item.createdAt))
  const pending = leaves.filter(item => item.status === '待审批').length

  const lines = [
    `【班级${title}】`,
    [data.classInfo.className, from === to ? from : `${from} 至 ${to}`].filter(Boolean).join(' · '),
    '',
    '一、出勤情况',
    ...(rows.length ? [
      `已登记 ${rows.length} 人次，到课 ${present} 人次（${Number((present * 100 / rows.length).toFixed(1))}%），其中迟到 ${count('迟到')} 人次、早退 ${count('早退')} 人次。`,
      `病假 ${count('病假')} 人次，事假 ${count('事假')} 人次，旷课 ${count('旷课')} 人次。`,
    ] : ['所选日期内没有考勤记录。']),
    '',
    '二、作业收交',
    work.length
      ? `期间登记了 ${work.length} 项作业，按目前的收交记录，未交 ${missing} 人次，迟交 ${late} 人次。`
      : '所选日期内没有新增作业记录。',
    '',
    '三、班务记录',
    `登记加分 ${additions} 条、减分 ${deductions} 条，记录了 ${talkCount} 次谈话和 ${contactCount} 次家校联系。`,
    `期间收到请假申请 ${leaves.length} 件${pending ? '，其中 ' + pending + ' 件待审批' : ''}。`,
  ]
  if (extra.trim()) lines.push('', '四、活动补充', extra.trim())
  return lines.join('\n')+reportLines(data,from,to)
}

function monthReport(data: AppData, month: string) {
  const [year, number] = month.split('-').map(Number)
  const end = new Date(year, number, 0).getDate()
  return report(data, '月报', month + '-01', month + '-' + end)
}

function CopyButton({ text }: { text: string }) {
  const [ok, setOk] = useState(false)
  return (
    <div className="flex gap-2 flex-wrap">
    <Button size="sm" onClick={()=>exportWord(text,text.split('】')[0].replace('【',''))}><Download/>导出 Word</Button>
    <Button variant="outline" size="sm" onClick={async () => {
      try { await navigator.clipboard.writeText(text) } catch { return alert("请手动选择并复制预览文本") }
      setOk(true)
      setTimeout(() => setOk(false), 1500)
    }}>
      {ok ? <Check className="h-4 w-4 mr-1 text-emerald-500" /> : <Copy className="h-4 w-4 mr-1" />}
      {ok ? '已复制' : '复制全文'}
    </Button></div>
  )
}

export default function Reports() {
  const {data:source,period} = useStore()
  const data=useMemo(()=>({...source,classInfo:{...source.classInfo,className:source.classInfo.className+' · '+period.term}}),[source,period.term])
  const t = today()

  // 周报默认本周一 ~ 今天
  const monday = useMemo(() => {
    const d = new Date()
    d.setDate(d.getDate() - ((d.getDay() + 6) % 7))
    return localDate(d)
  }, [])
  const [weekFrom, setWeekFrom] = useState(monday)
  const [weekTo, setWeekTo] = useState(t)
  const [weekExtra, setWeekExtra] = useState('')
  const [day, setDay] = useState(t)
  const [month, setMonth] = useState(t.slice(0, 7))

  const weekly = useMemo(() => !weekFrom || !weekTo || weekFrom>weekTo ? '请检查起止日期' : report(data, '周报', weekFrom, weekTo, weekExtra), [data, weekFrom, weekTo, weekExtra])
  const daily = useMemo(() => day ? report(data, '日报', day, day) : '请选择日期', [data, day])
  const monthly = useMemo(() => month ? monthReport(data, month) : '请选择月份', [data, month])

  return (
    <div className="report-page space-y-4 max-w-3xl">
      <div>
        <Button variant="outline" className="float-right" onClick={()=>window.print()}><Printer/>打印报告</Button><h1 className="text-2xl font-bold text-slate-800">班级报告</h1>
        <p className="text-sm text-slate-500 mt-1">日报 · 周报 · 月报，基于平台数据一键生成</p>
      </div>

      <Tabs defaultValue="weekly">
        <TabsList>
          <TabsTrigger value="daily">日报</TabsTrigger>
          <TabsTrigger value="weekly">周报</TabsTrigger>
          <TabsTrigger value="monthly">月报</TabsTrigger>
        </TabsList>

        <TabsContent value="daily" className="space-y-3">
          <Card><CardContent className="p-4 flex flex-wrap items-end gap-3">
            <div className="space-y-1.5"><Label className="text-xs text-slate-500">日期</Label>
              <Input type="date" value={day} onChange={(e) => setDay(e.target.value)} /></div>
            <CopyButton text={daily} />
          </CardContent></Card>
          <Card><CardHeader className="pb-2"><CardTitle className="text-base flex items-center gap-2"><FileText className="h-4 w-4 text-sky-500" />日报预览</CardTitle></CardHeader>
            <CardContent><pre className="whitespace-pre-wrap text-sm leading-relaxed font-sans">{daily}</pre></CardContent></Card>
        </TabsContent>

        <TabsContent value="weekly" className="space-y-3">
          <Card><CardContent className="p-4 flex items-end gap-3 flex-wrap">
            <div className="space-y-1.5"><Label className="text-xs text-slate-500">开始</Label>
              <Input type="date" value={weekFrom} onChange={(e) => setWeekFrom(e.target.value)} /></div>
            <div className="space-y-1.5"><Label className="text-xs text-slate-500">结束</Label>
              <Input type="date" value={weekTo} onChange={(e) => setWeekTo(e.target.value)} /></div>
            <div className="space-y-1.5 flex-1 min-w-48"><Label className="text-xs text-slate-500">本周活动补充（可留空）</Label>
              <Input placeholder="如：周三开展安全教育主题班会" value={weekExtra} onChange={(e) => setWeekExtra(e.target.value)} /></div>
            <CopyButton text={weekly} />
          </CardContent></Card>
          <Card><CardHeader className="pb-2"><CardTitle className="text-base flex items-center gap-2"><FileText className="h-4 w-4 text-emerald-500" />周报预览</CardTitle></CardHeader>
            <CardContent><pre className="whitespace-pre-wrap text-sm leading-relaxed font-sans">{weekly}</pre></CardContent></Card>
        </TabsContent>

        <TabsContent value="monthly" className="space-y-3">
          <Card><CardContent className="p-4 flex flex-wrap items-end gap-3">
            <div className="space-y-1.5"><Label className="text-xs text-slate-500">月份</Label>
              <Input type="month" value={month} onChange={(e) => setMonth(e.target.value)} /></div>
            <CopyButton text={monthly} />
          </CardContent></Card>
          <Card><CardHeader className="pb-2"><CardTitle className="text-base flex items-center gap-2"><FileText className="h-4 w-4 text-violet-500" />月报预览</CardTitle></CardHeader>
            <CardContent><pre className="whitespace-pre-wrap text-sm leading-relaxed font-sans">{monthly}</pre></CardContent></Card>
        </TabsContent>
      </Tabs>

      <p className="text-xs text-slate-400">报告按登记日期统计，作业收交和请假审批取当前状态。活动补充会原样写入，分享前请核对并移除个人信息。</p>
    </div>
  )
}
