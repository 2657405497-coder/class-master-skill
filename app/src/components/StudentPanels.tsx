import { useMemo, useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { Download, Eye, EyeOff, MessageCircle, Pencil, PhoneCall, Upload } from 'lucide-react'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { useStore, uid, today } from '@/lib/store'
import { STATUSES, maskedPhone, normalizedNo, previewRoster, rosterCsv } from '@/lib/studentRecords'
import type { Student } from '@/lib/data'

type Close = () => void
type Form = Omit<Student, 'id'>

export function StudentModal({ title, subtitle, children, onClose, wide, lock }: {
  title: string; subtitle: string; children: ReactNode; onClose: Close; wide?: boolean; lock?: boolean
}) {
  return (
    <Dialog open onOpenChange={open => { if (!open) onClose() }}>
      <DialogContent className={'people-dialog ' + (wide ? 'sm:max-w-2xl' : 'sm:max-w-lg')}
        onInteractOutside={e => { if (lock) e.preventDefault() }}>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{subtitle}</DialogDescription>
        </DialogHeader>
        {children}
      </DialogContent>
    </Dialog>
  )
}

export function EditStudent({ initial, dorms, onClose }: { initial?: Student; dorms: string[]; onClose: Close }) {
  const { data, setData } = useStore()
  const [form, setForm] = useState<Form>(initial ?? {
    name: '', studentNo: '', gender: '', status: '在读', role: '', phone: '', parentPhone: '', parentName: '',
    dorm: '待分配', enrollDate: today(), hometown: '',
  })
  const [error, setError] = useState('')
  const field = (key: keyof Form, label: string, type = 'text') => (
    <label>{label}<Input type={type} value={form[key] || ''} required={key === 'name' || key === 'studentNo'}
      onChange={e => setForm({ ...form, [key]: e.target.value })} /></label>
  )
  const menu = (key: keyof Form, label: string, options: readonly string[]) => (
    <label>{label}<select value={form[key] || ''} onChange={e => setForm({ ...form, [key]: e.target.value })}>
      {options.map(value => <option key={value} value={value}>{value||'未登记'}</option>)}
    </select></label>
  )
  function save() {
    const name = form.name.trim(), studentNo = form.studentNo?.trim()
    if (!name || !studentNo) return setError('姓名和学号不能为空。')
    if (data.students.some(s => s.id !== initial?.id && normalizedNo(s.studentNo) === normalizedNo(studentNo))) {
      return setError('此学号已在花名册中，请核对后再保存。')
    }
    const schoolNo=form.schoolNo?.trim()||''
    if(schoolNo && data.students.some(s=>s.id!==initial?.id && normalizedNo(s.schoolNo||'')===normalizedNo(schoolNo)))return setError('学籍号重复，请先核对。')
    const student = { ...form, schoolNo, dorm:form.dorm.trim()||'待分配', name, studentNo, id: initial?.id ?? uid() }
    setData(prev => ({
      ...prev, students: initial ? prev.students.map(s => s.id === student.id ? student : s) : [...prev.students, student],
    }))
    onClose()
  }
  return (
    <StudentModal title={initial ? '编辑学生' : '新增学生'} subtitle="姓名和学号必填。家庭信息仅在教师端使用。" onClose={onClose} lock>
      <form autoComplete="off" onSubmit={e => { e.preventDefault(); save() }}>
        <div className="people-fields">
          {field('name', '姓名 *')}{field('studentNo', '学号 *')}
          {menu('gender', '性别', ['', '男', '女'])}{menu('status', '学籍状态', STATUSES)}
          <label>宿舍<Input list="dorm-choices" value={form.dorm} placeholder="输入宿舍号或选走读" onChange={e=>setForm({...form,dorm:e.target.value})}/><datalist id="dorm-choices">{dorms.map(v=><option key={v} value={v}/>)}</datalist></label>{field('role', '班级职务')}
          {field('phone', '学生电话', 'tel')}{field('hometown', '籍贯')}
          {field('parentName', '家长姓名')}{field('parentPhone', '家长电话', 'tel')}
          {field('enrollDate', '入学日期', 'date')}{field('schoolNo','学籍号（选填）')}
        </div>
        <details className="school-edit">
          <summary>全日制学籍信息</summary>
          <div className="people-fields">
            {field('sourceClass', '来源班级')}
            {field('major', '所学专业')}
            {field('admissionYear', '招生年份')}
            {field('admissionSeason', '招生季度')}
            {field('level', '培养层次')}
            {field('duration', '学制')}
            {field('priorEducation', '以前学历')}
            {field('graduationSchool', '毕业学校')}
            {field('birthDate', '出生日期', 'date')}
            {field('ethnicity', '民族')}
            {field('interests', '兴趣爱好')}
          </div>
        </details>
        {error && <p role="alert" className="mt-3 text-rose-700">{error}</p>}
        <DialogFooter className="mt-5"><Button type="button" variant="outline" onClick={onClose}>取消</Button><Button type="submit">保存学生</Button></DialogFooter>
      </form>
    </StudentModal>
  )
}

function download(students: Student[], name: string, full = false) {
  const url = URL.createObjectURL(new Blob([rosterCsv(students, full)], { type: 'text/csv;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = name + '.csv'
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 3000)
}

export function ExportRoster({ students, scope, onClose }: { students: Student[]; scope: string; onClose: Close }) {
  const [full, setFull] = useState(false)
  return (
    <StudentModal title="导出花名册" subtitle={scope + ' · ' + students.length + ' 人，保存为 CSV 文件。'} onClose={onClose}>
      <div className="grid gap-2">
        <label className="people-choice"><input type="radio" name="scope" checked={!full} onChange={() => setFull(false)} />
          <span><b>日常名单</b><small>姓名、性别、学号、宿舍、状态、职务和入学日期</small></span></label>
        <label className="people-choice"><input type="radio" name="scope" checked={full} onChange={() => setFull(true)} />
          <span><b>完整名单</b><small>另含学籍号、联系信息、籍贯和已登记的全日制学籍信息。请妥善保存。</small></span></label>
      </div>
      <DialogFooter><Button variant="outline" onClick={onClose}>取消</Button><Button onClick={() => {
        download(students, (full ? '完整花名册_' : '日常花名册_') + today(), full)
        onClose()
      }}><Download />下载 {students.length} 人名单</Button></DialogFooter>
    </StudentModal>
  )
}

export function ImportRoster({ onClose, onAdded }: { onClose: Close; onAdded: (count: number) => void }) {
  const { data, setData } = useStore()
  const [text, setText] = useState('')
  const [message, setMessage] = useState('')
  const [fallback, setFallback] = useState<'' | Student['gender']>('')
  const { added, errors, missingGender, temp } = useMemo(() => previewRoster(text, data.students, fallback), [text, data.students, fallback])
  const blocked = !added.length || (missingGender > 0 && !fallback) || Boolean(message)
  async function load(file: File) {
    setText('')
    setFallback('')
    if (file.size > 2 * 1024 * 1024) return setMessage('请选择不超过 2 MB 的 CSV 或文本文件。')
    setMessage('正在读取…')
    try {
      const buffer = await file.arrayBuffer()
      let result = new TextDecoder('utf-8').decode(buffer)
      if (result.includes('\uFFFD')) result = new TextDecoder('gb18030', { fatal: true }).decode(buffer)
      setText(result)
      setMessage('')
    } catch {
      setMessage('读取失败，请用表格软件另存为 UTF-8 CSV 后重试。')
    }
  }
  function submit() {
    if (blocked) return
    const batch = added.map(s => ({ ...s, id: uid() }))
    setData(prev => ({ ...prev, students: [...prev.students, ...batch] }))
    onAdded(added.length)
  }
  return (
    <StudentModal title="批量导入学生" subtitle="粘贴 Excel 表格或上传 CSV。含表头时按列名匹配，已有学号不会被覆盖。" onClose={onClose} wide lock>
      <div className="flex flex-wrap items-center gap-2">
        <label className="people-file"><Upload size={15} />选择文件<input className="sr-only" type="file" accept=".csv,.txt,.tsv"
          onChange={e => { const file = e.target.files?.[0]; if (file) void load(file); e.target.value = '' }} /></label>
        <Button variant="outline" onClick={() => download([], '花名册导入模板', true)}><Download />下载模板</Button>
      </div>
      <Textarea aria-label="待导入的花名册" rows={5} value={text} className="min-h-28" placeholder="姓名,性别,学号,电话,家长姓名,家长电话,宿舍,籍贯,状态,职务,入学日期"
        onChange={e => { setText(e.target.value); setMessage('') }} />
      {message && <p role="status">{message}</p>}
      {missingGender > 0 && <label className="flex flex-wrap items-center gap-2">{missingGender} 行未填性别
        <select value={fallback} onChange={e => setFallback(e.target.value as Student['gender'] | '')}>
          <option value="">请补充或统一选择</option><option>男</option><option>女</option>
        </select>
      </label>}
      {text.trim() && <div className="people-preview">
        <p><strong>可导入 {added.length} 人</strong> 跳过 {errors.length} 行{temp > 0 && ' 其中 ' + temp + ' 人将获临时学号'}</p>
        {errors.length > 0 && <div role="alert" className="mt-2 max-h-24 overflow-y-auto text-rose-700">{errors.slice(0, 100).map((err, i) => <p key={i}>{err}</p>)}{errors.length > 100 && <p>仅显示前 100 项。</p>}</div>}
        {added.slice(0, 4).map(s => <div key={s.studentNo} className="mt-2 grid grid-cols-3 gap-2">
          <span>{s.name} · {s.gender}</span><span>{s.studentNo}</span><span>{s.dorm}</span>
        </div>)}
        {added.length > 4 && <small className="mt-2 block">仅预览前 4 人</small>}
      </div>}
      <DialogFooter><Button variant="outline" onClick={onClose}>取消</Button>
        <Button disabled={blocked} onClick={submit}>{errors.length > 0 ? '跳过问题行，' : ''}导入 {added.length} 人</Button>
      </DialogFooter>
    </StudentModal>
  )
}

export function StudentProfile({ student: s, onClose, onEdit }: { student: Student; onClose: Close; onEdit: Close }) {
  const { data } = useStore()
  const [show, setShow] = useState(false)
  const [tab, setTab] = useState('概览')
  const mine = (r: { studentId: string }) => r.studentId === s.id
  const att = data.attendance.filter(mine)
  const conduct = data.conduct.filter(mine)
  const grades = data.grades.filter(mine)
  const talks = data.talks.filter(mine)
  const contacts = data.contacts.filter(mine)
  const leaves = data.leaves.filter(mine)
  const approved = leaves.filter(l => l.status === '已批准').sort((a, b) => a.start.localeCompare(b.start))
  let end = -Infinity, days = 0
  for (const leave of approved) {
    const start = Date.parse(leave.start) / 86400000, last = Date.parse(leave.end) / 86400000
    if (Number.isFinite(start) && Number.isFinite(last) && last >= start) {
      days += Math.max(0, last - Math.max(start, end + 1) + 1)
      end = Math.max(end, last)
    }
  }
  const hw = data.homework.filter(h => h.missingIds.includes(s.id) || h.lateIds.includes(s.id))
  const student = encodeURIComponent(s.id)
  const stats = [
    ['出勤天数', att.filter(a => a.status === '出勤').length], ['迟到 / 早退', att.filter(a => ['迟到', '早退'].includes(a.status)).length],
    ['旷课次数', att.filter(a => a.status === '旷课').length], ['批准假期（天）', days],
    ['德育量化', 100 + conduct.reduce((sum, c) => sum + (c.kind === '加分' ? c.points : -c.points), 0)],
    ['成绩记录', grades.length], ['谈心谈话', talks.length], ['家校联系', contacts.length],
  ]
  const info = [
    ['学籍号', show?s.schoolNo:s.schoolNo&&('•••• '+s.schoolNo.slice(-4))], ['性别', s.gender], ['宿舍', s.dorm], ['入学日期', s.enrollDate], ['学生电话', show ? s.phone : maskedPhone(s.phone)],
    ['家长', show ? s.parentName : s.parentName && s.parentName.slice(0, 1) + '••'],
    ['家长电话', show ? s.parentPhone : maskedPhone(s.parentPhone)], ['籍贯', show ? s.hometown : s.hometown && '已隐藏'],
  ]
  const entries = [
    ...contacts.map(c => ({ date: c.date, title: '家校沟通 · ' + c.method, body: c.content, follow: c.followUp })),
    ...talks.map(t => ({ date: t.date, title: t.topic + ' · ' + t.mood, body: t.content, follow: t.followUp })),
  ].sort((a, b) => b.date.localeCompare(a.date))
  const daily = [
    ...leaves.map(l => ({ date: l.start, title: l.type + ' · ' + l.status, body: l.start + ' 至 ' + l.end + ' ' + l.reason })),
    ...conduct.map(c => ({ date: c.date, title: c.category + (c.kind === '加分' ? ' +' : ' −') + c.points, body: c.reason })),
    ...att.map(a => ({ date: a.date, title: '考勤 · ' + a.status, body: '' })),
  ].sort((a, b) => b.date.localeCompare(a.date))
  const study = [
    ...hw.map(h => ({ date: h.deadline, title: h.title, body: h.subject + ' · ' + (h.missingIds.includes(s.id) ? '未交' : '补交') })),
    ...grades.map(g => ({ date: g.exam, title: g.subject + ' · ' + g.score + ' 分', body: '' })),
    ...data.comments.filter(mine).map(c => ({ date: c.term, title: '学期评语', body: c.content })),
  ]
  const rows = tab === '沟通' ? entries : tab === '日常' ? daily : study
  return (
    <StudentModal title={s.name + ' 的个人档案'} subtitle={[s.studentNo, s.status, s.role].filter(Boolean).join(' · ')} onClose={onClose} wide>
      <div className="flex flex-wrap gap-2">
        <Button asChild size="sm"><Link to={'/parents?student=' + student + '&new=1'}><PhoneCall />记沟通</Link></Button>
        <Button asChild size="sm" variant="outline"><Link to={'/talks?student=' + student + '&new=1'}><MessageCircle />记谈话</Link></Button>
        <Button size="sm" variant="outline" onClick={onEdit}><Pencil />编辑</Button>
      </div>
      <div className="people-switch">{['概览', '学籍', '日常', '学习', '沟通'].map(label =>
        <button key={label} aria-pressed={tab === label} onClick={() => setTab(label)}>{label}</button>)}</div>
      {tab === '概览' ? <>
        <div className="flex items-center justify-between gap-2"><h3 className="font-semibold">基础信息</h3>
          <Button size="sm" variant="ghost" onClick={() => setShow(!show)}>{show ? <EyeOff /> : <Eye />}{show ? '隐藏' : '查看'}私人信息</Button>
        </div>
        <div className="people-grid">{info.map(([label, value]) => <div key={label}><small>{label}</small>{value || '—'}</div>)}</div>
        <h3 className="font-semibold">在校表现</h3>
        <div className="people-grid counts">{stats.map(([label, value]) => <div key={label}><small>{label}</small><strong>{value}</strong></div>)}</div>
      </> : tab === '学籍' ? <>
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-semibold">全日制学籍信息</h3>
          <Button size="sm" variant="ghost" onClick={() => setShow(!show)}>{show ? <EyeOff /> : <Eye />}{show ? '隐藏' : '查看'}私人信息</Button>
        </div>
        <div className="people-grid">
          {[['来源班级',s.sourceClass],['所学专业',s.major],['招生年份',s.admissionYear],['招生季度',s.admissionSeason],['培养层次',s.level],['学制',s.duration],['以前学历',s.priorEducation],['毕业学校',s.graduationSchool],['出生日期',s.birthDate],['民族',s.ethnicity],['兴趣爱好',s.interests],['入学日期',s.enrollDate]].map(([label,value])=>
            <div key={label}><small>{label}</small>{!value?'—':(!show&&['民族','出生日期','毕业学校','兴趣爱好'].includes(label||''))?'已隐藏':value}</div>)}
        </div>
      </> : <div className="max-h-[46vh] min-h-32 overflow-y-auto">
        {!rows.length && <p className="py-10 text-center text-slate-500">暂无{tab}记录</p>}
        {rows.map((r, i) => <article key={i} className="border-b py-3 last:border-0">
          <div className="flex flex-wrap justify-between gap-1"><b>{r.title}</b><small>{r.date}</small></div>
          {r.body && <p className="mt-1 whitespace-pre-wrap text-slate-600">{r.body}</p>}
          {'follow' in r && typeof r.follow === 'string' && r.follow && <p className="mt-2 text-[#197664]">跟进 · {r.follow}</p>}
        </article>)}
      </div>}
    </StudentModal>
  )
}

