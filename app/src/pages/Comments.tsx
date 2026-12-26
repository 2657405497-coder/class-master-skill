import {commentNotes} from '@/lib/reuse'
import { useMemo, useState } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Textarea } from '@/components/ui/textarea'
import { Checkbox } from '@/components/ui/checkbox'
import { Copy, Check, Sparkles, Save } from 'lucide-react'
import { useStore, uid, today } from '@/lib/store'
import { buildProfiles, genComment } from '@/lib/comments'

export default function Comments() {
  const { data, setData,period } = useStore()
  const [term, setTerm] = useState(period.term)
  const terms=[...new Set([period.term,...data.comments.map(r=>r.term)])]
  const old=term!==period.term
  const readonly=old||period.archived
  const [copied, setCopied] = useState<string | null>(null)
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [edits, setEdits] = useState<Record<string, string>>({})

  const profiles = useMemo(() => buildProfiles(data), [data])

  // 手工修改优先。旧版存档仅供查阅。
  const commentOf = (sid: string): string => {
    if (edits[sid] !== undefined) return edits[sid]
    const saved = data.comments.find((c) => c.studentId === sid && c.term === term)
    if (saved) return saved.content
    if(old)return ''
    const p = profiles.find((x) => x.student.id === sid)
    return p ? genComment(p, term) : ''
  }

  const copy = (id: string, text: string) => {
    navigator.clipboard.writeText(text)
    setCopied(id)
    setTimeout(() => setCopied(null), 1500)
  }

  const saveAll = () => {
    if(readonly)return
    setData((prev) => {
      const others = prev.comments.filter((c) => c.term !== term || !profiles.some(p=>p.student.id===c.studentId))
      const batch = profiles.map((p) => ({
        id: uid(), studentId: p.student.id, term, content: commentOf(p.student.id), updatedAt: today(),
      }))
      return { ...prev, comments: [...others, ...batch] }
    })
    alert(`已提交存档，请确认页面显示已存至本机。${profiles.length} 条「${term}」评语`)
  }

  const copyAll = () => {
    const ids = (selected.size ? [...selected] : profiles.map((p) => p.student.id)).filter(id=>!old||commentOf(id))
    const text = ids.map((sid) => {
      const p = profiles.find((x) => x.student.id === sid)
      return p ? `${p.student.name}：${commentOf(sid)}` : ''
    }).filter(Boolean).join('\n\n')
    copy('__all__', text)
  }

  const toggleAll = (checked: boolean) =>
    setSelected(checked ? new Set(profiles.map((p) => p.student.id)) : new Set())

  return (
    <div className="space-y-4 max-w-4xl">
      <div>
        <h1 className="text-2xl font-bold text-slate-800">批量评语</h1>
        <p className="text-sm text-slate-500 mt-1">
          根据已录入的记录生成评语草稿。资料不足时只提供建议，存档前请逐条核对。
        </p>
      </div>

      <Card>
        <CardContent className="p-4 flex items-end gap-3 flex-wrap">
          <div className="space-y-1.5">
            <span className="text-xs text-slate-500">学期</span>
            <select className="border rounded-lg p-2 max-w-full" aria-label="查阅评语存档" value={term} onChange={e=>{
              if(Object.keys(edits).length&&!confirm('切换会放弃本页未存档的修改，确认继续？'))return
              setTerm(e.target.value);setEdits({});setSelected(new Set())
            }}>{terms.map(t=><option key={t} value={t}>{t===period.term?t:t+' · 旧存档'}</option>)}</select>
          </div>
          <Button disabled={readonly} onClick={saveAll}><Save className="h-4 w-4 mr-1" />存档全班评语</Button>
          <Button variant="outline" onClick={copyAll}>
            {copied === '__all__' ? <Check className="h-4 w-4 mr-1 text-emerald-500" /> : <Copy className="h-4 w-4 mr-1" />}
            复制{selected.size ? `选中 ${selected.size} 条` : '全部'}
          </Button>
          <label className="flex items-center gap-2 text-sm text-slate-500 ml-auto">
            <Checkbox checked={selected.size === profiles.length && profiles.length > 0}
              onCheckedChange={(c) => toggleAll(!!c)} />全选
          </label>
        </CardContent>
      </Card>

      <div className="space-y-2">
        {profiles.map((p) => {
          const saved = data.comments.some((c) => c.studentId === p.student.id && c.term === term)
          return (
            <Card key={p.student.id}>
              <CardContent className="p-4 space-y-2">
                <div className="flex items-center gap-2 flex-wrap">
                  <Checkbox checked={selected.has(p.student.id)}
                    onCheckedChange={(c) => {
                      const next = new Set(selected)
                      if (c) next.add(p.student.id); else next.delete(p.student.id)
                      setSelected(next)
                    }} />
                  <span className="font-medium">{p.student.name}</span>
                  {p.rank !== null && <Badge variant="secondary">班级第 {p.rank}/{p.total}</Badge>}
                  {p.avg !== null && <Badge variant="secondary">均分 {p.avg}</Badge>}
                  {p.conductNet !== 0 && (
                    <Badge variant={p.conductNet > 0 ? 'default' : 'destructive'}>
                      量化 {p.conductNet > 0 ? '+' : ''}{p.conductNet}
                    </Badge>
                  )}
                  {p.attRate !== null && <Badge variant="secondary">出勤 {p.attRate}%</Badge>}
                  {p.needFocus && <Badge variant="destructive">需关注</Badge>}
                  {saved && <Badge variant="outline" className="text-emerald-600 border-emerald-300">已存档</Badge>}
                  <Button size="icon" variant="ghost" className="h-7 w-7 ml-auto"
                    onClick={() => copy(p.student.id, commentOf(p.student.id))}>
                    {copied === p.student.id ? <Check className="h-4 w-4 text-emerald-500" /> : <Copy className="h-4 w-4" />}
                  </Button>
                </div>
                {!readonly&&commentNotes(data,p.student.id).map(r=><div className="cm-source" key={r.id}>
                  <span>谈话素材 · {r.date} {r.summary}</span>
                  <button type="button" disabled={commentOf(p.student.id).includes(r.summary!.trim())}
                   onClick={()=>setEdits({...edits,[p.student.id]:commentOf(p.student.id).trim()+' '+r.summary!.trim()})}>
                    {commentOf(p.student.id).includes(r.summary!.trim())?'已引用':'加入评语'}</button></div>)}
                <Textarea readOnly={readonly}
                  className="text-sm leading-relaxed"
                  rows={2}
                  value={commentOf(p.student.id)}
                  onChange={(e) => setEdits((prev) => ({ ...prev, [p.student.id]: e.target.value }))}
                />
              </CardContent>
            </Card>
          )
        })}
      </div>

      <Card className="bg-amber-50/50 border-amber-200">
        <CardHeader className="pb-2"><CardTitle className="text-sm flex items-center gap-2"><Sparkles className="h-4 w-4 text-amber-500" />生成说明</CardTitle></CardHeader>
        <CardContent className="text-xs text-slate-500 space-y-1">
          <p>· 根据在读学生现有记录生成建议。成绩取最后录入的考试，全科齐全才显示排名，允许并列。</p>
          <p>· 按当前班级和学期生成。旧存档仅供查阅，切换班级或学期请到数据与设置。</p>
          <p>· 仅在对应学期内存档，先逐条核对。旧版未分学期的记录请人工核实。</p>
        </CardContent>
      </Card>
    </div>
  )
}
