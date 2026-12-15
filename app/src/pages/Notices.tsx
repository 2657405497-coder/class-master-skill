import { useState } from 'react'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Megaphone, Copy, Zap } from 'lucide-react'
import { cn } from '@/lib/utils'
import { NOTICE_SCENARIOS, type NoticeStyle } from '@/lib/content'

const STYLES: NoticeStyle[] = ['微信群口语版', '短信精简版', '正式公文版']

export default function Notices() {
  const [scenarioId, setScenarioId] = useState(NOTICE_SCENARIOS[0].id)
  const [style, setStyle] = useState<NoticeStyle>('微信群口语版')
  const [inputs, setInputs] = useState<Record<string, string>>({})
  const [output, setOutput] = useState('')

  const scenario = NOTICE_SCENARIOS.find((s) => s.id === scenarioId)!

  const generate = () => {
    const missing = scenario.fields.filter((f) => !inputs[f.key]?.trim())
    if (missing.length) return alert(`请先填写：${missing.map((f) => f.label).join('、')}`)
    setOutput(scenario.build(style, inputs))
  }

  const copy = () => { navigator.clipboard.writeText(output); alert('已复制，可直接粘贴发送') }

  return (
    <div className="space-y-4 max-w-4xl">
      <div>
        <h1 className="text-2xl font-bold text-slate-800">家校沟通协同中心 · 通知一键生成</h1>
        <p className="text-sm text-slate-500 mt-1">选场景、填关键信息、选风格，3 步生成可直接发送的通知</p>
      </div>

      <Card>
        <CardContent className="p-4 space-y-4">
          <div>
            <Label className="text-xs text-slate-500">第 1 步 · 选择场景</Label>
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 mt-2">
              {NOTICE_SCENARIOS.map((s) => (
                <button
                  key={s.id}
                  onClick={() => { setScenarioId(s.id); setInputs({}); setOutput('') }}
                  className={cn(
                    'rounded-lg border p-3 text-sm transition-colors',
                    scenarioId === s.id ? 'border-sky-500 bg-sky-50 text-sky-700 font-medium' : 'border-slate-200 text-slate-600 hover:border-slate-400',
                  )}
                >
                  <Megaphone className="h-4 w-4 mx-auto mb-1" />
                  {s.name}
                </button>
              ))}
            </div>
          </div>

          <div>
            <Label className="text-xs text-slate-500">第 2 步 · 填写关键信息</Label>
            <div className="grid sm:grid-cols-2 gap-3 mt-2">
              {scenario.fields.map((f) => (
                <div key={f.key} className="space-y-1">
                  <Label className="text-xs">{f.label}</Label>
                  <Input placeholder={f.placeholder} value={inputs[f.key] ?? ''} onChange={(e) => setInputs({ ...inputs, [f.key]: e.target.value })} />
                </div>
              ))}
            </div>
          </div>

          <div>
            <Label className="text-xs text-slate-500">第 3 步 · 选择风格并生成</Label>
            <div className="flex gap-2 mt-2 flex-wrap">
              {STYLES.map((s) => (
                <Button key={s} variant={style === s ? 'default' : 'outline'} size="sm" onClick={() => { setStyle(s); setOutput('') }}>{s}</Button>
              ))}
              <Button onClick={generate} className="ml-auto bg-emerald-600 hover:bg-emerald-700"><Zap className="h-4 w-4 mr-1" />一键生成</Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {output && (
        <Card>
          <CardContent className="p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium">{scenario.name} · {style}</span>
              <Button size="sm" onClick={copy}><Copy className="h-4 w-4 mr-1" />复制发送</Button>
            </div>
            <Textarea rows={Math.min(14, output.split('\n').length + 2)} value={output} onChange={(e) => setOutput(e.target.value)} className="text-sm leading-relaxed" />
            <p className="text-xs text-slate-400">生成内容支持直接编辑修改，复制后粘贴到微信/短信即可发送</p>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
