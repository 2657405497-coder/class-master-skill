import { term as currentTerm } from '@/lib/calendar'
import { useMemo, useState } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Checkbox } from '@/components/ui/checkbox'
import { Copy, Check, Sparkles, Save } from 'lucide-react'
import { useStore, uid, today } from '@/lib/store'
import { buildProfiles, genComment } from '@/lib/comments'

export default function Comments() {
  const { data, setData } = useStore()
  const [term, setTerm] = useState(currentTerm())
  const [copied, setCopied] = useState<string | null>(null)
  const [selected, setSelected] = useState<Set<string>>(new Set())
  const [edits, setEdits] = useState<Record<string, string>>({})

  const profiles = useMemo(() => buildProfiles(data), [data])

  // 已存档评语优先，其次手工修改，再次自动生成
  const commentOf = (sid: string): string => {
    if (edits[sid] !== undefined) return edits[sid]
    const saved = data.comments.find((c) => c.studentId === sid && c.term === term)
    if (saved) return saved.content
    const p = profiles.find((x) => x.student.id === sid)
    return p ? genComment(p, term) : ''
  }

  const copy = (id: string, text: string) => {
    navigator.clipboard.writeText(text)
    setCopied(id)
    setTimeout(() => setCopied(null), 1500)
  }

  const saveAll = () => {
    setData((prev) => {
      const others = prev.comments.filter((c) => c.term !== term || !profiles.some(p=>p.student.id===c.studentId))
      const batch = profiles.map((p) => ({
        id: uid(), studentId: p.student.id, term, content: commentOf(p.student.id), updatedAt: today(),
      }))
      return { ...prev, comments: [...others, ...batch] }
    })
    alert(`已存档 ${profiles.length} 条「${term}」评语`)
  }

  const copyAll = () => {
    const ids = selected.size ? [...selected] : profiles.map((p) => p.student.id)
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
            <Input className="w-56" value={term} onChange={(e) => {setTerm(e.target.value);setEdits({})}} />
          </div>
          <Button onClick={saveAll}><Save className="h-4 w-4 mr-1" />存档全班评语</Button>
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
                <Textarea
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
          <p>· 学期名称用于存档，生成时不会按学期过滤记录，请结合实际情况核对。</p>
          <p>· 可直接在文本框中修改，「存档全班评语」后长期保存，期末操行评定可直接引用。</p>
        </CardContent>
      </Card>
    </div>
  )
}
