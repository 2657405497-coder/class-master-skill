import { lazy, Suspense, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router'
import { Download, Pencil, Plus, Search, Trash2, Upload, Users, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { DialogFooter } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { useStore } from '@/lib/store'
import { type Student } from '@/lib/data'
import { STATUSES, maskedPhone, withoutStudents } from '@/lib/studentRecords'
import { EditStudent, ExportRoster, ImportRoster, StudentModal, StudentProfile } from '@/components/StudentPanels'
import './student.css'
const RegistryImporter=lazy(()=>import('@/components/RegistryImporter'))

type Panel = 'add' | 'edit' | 'batch' | 'remove' | 'export' | 'import' | ''

export default function Students() {
  const { data, setData, studentById } = useStore()
  const [params, setParams] = useSearchParams()
  const [kw, search] = useState('')
  const [status, setStatus] = useState('')
  const [dorm, setDorm] = useState('')
  const [major, setMajor] = useState('')
  const [sourceClass, setSourceClass] = useState('')
  const majors = useMemo(() => [...new Set(data.students.map(s=>s.major).filter(Boolean))], [data.students])
  const classes = useMemo(() => [...new Set(data.students.map(s=>s.sourceClass).filter(Boolean))], [data.students])
  const [order, setOrder] = useState('')
  const [selection, select] = useState<Set<string>>(new Set())
  const [panel, display] = useState<Panel>('')
  const [targets, setTargets] = useState<string[]>([])
  const [update, setUpdate] = useState<{ status?: Student['status']; dorm?: string }>({})
  const [message, setMessage] = useState('')
  const [agree, setAgree] = useState(false)
  const registry=params.get('import')==='registry'
  const showRegistry=(show:boolean)=>{
    const p=new URLSearchParams(params)
    if(show)p.set('import','registry');else p.delete('import')
    setParams(p,{replace:true})
  }
  const profile = studentById(params.get('student') ?? '')
  const dorms = useMemo(() => [...new Set([...data.students.map(s => s.dorm).filter(Boolean), '走读', '待分配'])], [data.students])
  const list = useMemo(() => {
    const terms = kw.toLowerCase().trim().split(/\s+/)
    const people = data.students.filter(s => (!status || s.status === status) && (!dorm || s.dorm === dorm) &&
      (!major || s.major === major) && (!sourceClass || s.sourceClass === sourceClass) &&
      terms.every(term => [s.name, s.studentNo, s.schoolNo||'', s.dorm, s.role, s.major, s.sourceClass].join(' ').toLowerCase().includes(term)))
    if (order === 'name' || order === 'studentNo' || order === 'dorm') {
      const collator = new Intl.Collator('zh-CN', { numeric: true })
      people.sort((a, b) => collator.compare(a[order], b[order]))
    }
    return people
  }, [data.students, kw, status, dorm, order, major, sourceClass])
  const selected = list.filter(s => selection.has(s.id))
  const all = selected.length > 0 && selected.length === list.length
  const matching = (rows: Student[]) => rows.map(s => s.id)
  const changed = Boolean(status || dorm || kw || major || sourceClass)
  const counts = (filter: string) => data.students.filter(s => !filter || s.status === filter).length
  const focus = (id = '') => {
    const next = new URLSearchParams(params)
    if (id) next.set('student', id)
    else next.delete('student')
    setParams(next, { replace: !id })
  }
  const filterChanged = () => { select(new Set()); setMessage('') }
  const reset = () => { search(''); setStatus(''); setDorm(''); setMajor(''); setSourceClass(''); filterChanged() }
  function open(next: Panel, ids = matching(selected)) {
    setTargets(ids)
    setAgree(false)
    setUpdate({})
    setMessage('')
    display(next)
  }
  function toggle(id: string) {
    const next = new Set(selection)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    select(next)
  }
  function changeDorm(student: Student, value: string) {
    setData(prev => ({ ...prev, students: prev.students.map(s => s.id === student.id ? { ...s, dorm: value } : s) }))
    filterChanged()
    setMessage(student.name + ' 的住宿信息已改为 ' + value)
  }
  const close = () => display('')
  const records = targets.map(studentById).filter((s): s is Student => Boolean(s))
  function applyBatch(remove = false) {
    if (!records.length || (remove && !agree)) return
    const ids = new Set(targets)
    setData(prev => remove ? withoutStudents(prev, ids) : ({
      ...prev, students: prev.students.map(s => ids.has(s.id) ? { ...s, dorm: update.dorm || s.dorm, status: update.status || s.status } : s),
    }))
    close()
    filterChanged()
    setMessage((remove ? '已删除 ' : '已更新 ') + records.length + ' 名学生的资料')
  }
  return (
    <div className="people">
      <header className="people-header">
        <div><h1>学生花名册</h1><p>全班 {data.students.length} 人 · 在读 {counts('在读')} 人 · 走读 {data.students.filter(s => s.dorm === '走读').length} 人</p></div>
        <div className="people-actions">
          <Button onClick={()=>showRegistry(true)}><Upload/>导入学籍</Button>
          <Button variant="outline" title="快速粘贴名单或上传 CSV" onClick={() => open('import')}>粘贴 / CSV</Button>
          <Button variant="outline" disabled={!list.length} onClick={() => open('export', matching(selected.length ? selected : list))}>
            <Download />{selected.length ? '导出选中' : '导出'}</Button>
          <Button variant="outline" onClick={() => open('add')}><Plus />新增学生</Button>
        </div>
      </header>
      {message && <div className="people-message" role="status">{message}<button onClick={() => setMessage('')} aria-label="关闭提示"><X size={16} /></button></div>}
      {params.has('student') && !profile && <div role="status" className="people-message">未找到该学生。<button onClick={() => focus()}>关闭</button></div>}
      <section className="people-card">
        <div className="people-toolbar">
          <div className="people-switch">{['', ...STATUSES].map(value =>
            <button key={value} aria-pressed={status === value} onClick={() => { setStatus(value); filterChanged() }}>
              {value || '全部'} <span>{counts(value)}</span>
            </button>)}</div>
          <label className="people-search"><Search size={16} /><Input aria-label="搜索学生" type="search" value={kw} placeholder="姓名、学号、专业或宿舍"
            onChange={e => { search(e.target.value); filterChanged() }} /></label>
          <select value={dorm} aria-label="按宿舍筛选" onChange={e => { setDorm(e.target.value); filterChanged() }}>
            <option value="">所有宿舍</option>{dorms.map(d => <option key={d}>{d}</option>)}
          </select>
          <select value={order} aria-label="排序" onChange={e => setOrder(e.target.value)}>
            <option value="">原始顺序</option><option value="studentNo">按学号</option><option value="name">按姓名</option><option value="dorm">按宿舍</option>
          </select>
        </div>
        {(majors.length>0 || classes.length>0 || major || sourceClass) && <div className="registry-filter">
          <strong>学籍分组</strong>
          {!!(majors.length || major) && <select aria-label="按专业筛选" value={major} onChange={e=>{setMajor(e.target.value);filterChanged()}}>
            <option value="">全部专业</option>{majors.map(m=><option key={m} value={m}>{m}</option>)}
          </select>}
          {!!(classes.length || sourceClass) && <select aria-label="按来源班级筛选" value={sourceClass} onChange={e=>{setSourceClass(e.target.value);filterChanged()}}>
            <option value="">全部来源班级</option>{classes.map(m=><option key={m} value={m}>{m}</option>)}
          </select>}
          <span>{majors.length} 个专业，{classes.length} 个来源班级</span>
        </div>}
        {(changed || selected.length > 0) && <div className="people-selection">
          <b>匹配 {list.length} 人{selected.length > 0 && '，已选 ' + selected.length + ' 人'}</b>
          {changed && <button onClick={reset}>重置筛选</button>}
          {selected.length > 0 && <>
            <Button variant="outline" size="sm" onClick={() => open('batch')}>批量修改</Button>
            <Button variant="ghost" size="sm" className="text-rose-700" onClick={() => open('remove')}>删除选中</Button>
            <button onClick={() => select(new Set())}>取消选择</button>
          </>}
        </div>}
        <div className="person-row person-head">
          <input type="checkbox" checked={all} ref={el => { if (el) el.indeterminate = !all && !!selected.length }}
            onChange={() => select(new Set(all ? [] : matching(list)))} disabled={!list.length} aria-label="全选当前列表" />
          <span>学生 / 学号</span><span>性别</span><span>{majors.length?'专业 / 职务':'班级职务'}</span><span>住宿</span><span>家长电话</span><span>状态</span><span>操作</span>
        </div>
        {list.map(s => <div className="person-row" key={s.id} data-selected={selection.has(s.id)}>
          <input type="checkbox" checked={selection.has(s.id)} onChange={() => toggle(s.id)} aria-label={'选择' + s.name} />
          <button className="person-id" onClick={() => focus(s.id)} title={'查看' + s.name + '的个人档案'}>
            <span className="person-avatar" aria-hidden>{s.name.slice(0, 1)}</span>
            <span><b>{s.name}</b><small>{s.studentNo}</small></span>
          </button>
          <span>{s.gender||'—'}</span><span className="roster-major" title={s.sourceClass}>{s.major && <b>{s.major}</b>}{s.role || (!s.major && '—')}</span>
          <select value={s.dorm || '待分配'} aria-label={s.name + '宿舍'} onChange={e => changeDorm(s, e.target.value)}>
            {dorms.map(d => <option key={d}>{d}</option>)}
          </select>
          <span className="person-phone">{maskedPhone(s.parentPhone)}</span>
          <span className="person-pill" data-green={s.status === '在读'}>{s.status}</span>
          <div className="person-tools">
            <button onClick={() => focus(s.id)} className="person-details">档案</button>
            <button title="编辑" aria-label={'编辑' + s.name} onClick={() => open('edit', [s.id])}><Pencil size={15} /></button>
            <button title="删除" aria-label={'删除' + s.name} onClick={() => open('remove', [s.id])}><Trash2 size={15} /></button>
          </div>
        </div>)}
        {!list.length && <div className="people-empty"><Users />
          <b>{changed ? '没有匹配的学生' : '花名册还是空的'}</b>
          <Button variant="outline" onClick={changed ? reset : () => showRegistry(true)}>{changed ? '重置筛选' : '从 Excel 导入学生学籍'}</Button>
        </div>}
      </section>
      {registry&&<Suspense fallback={<div role="status">正在加载导入工具…</div>}><RegistryImporter onClose={()=>showRegistry(false)} onAdded={n=>{reset();showRegistry(false);setMessage('已处理 '+n+' 名学生的学籍信息')}}/></Suspense>}
      {profile && !panel && !registry && <StudentProfile key={profile.id} student={profile} onClose={() => focus()} onEdit={() => open('edit', [profile.id])} />}
      {(panel === 'add' || (panel === 'edit' && records.length > 0)) && <EditStudent initial={panel === 'edit' ? records[0] : undefined} dorms={dorms} onClose={close} />}
      {panel === 'export' && <ExportRoster students={records} scope={selected.length ? '选中学生' : changed ? '当前筛选结果' : '全班学生'} onClose={close} />}
      {panel === 'import' && <ImportRoster onClose={close} onAdded={n => { reset(); close(); setMessage('已导入 ' + n + ' 名学生') }} />}
      {(panel === 'batch' || panel === 'remove') && <StudentModal onClose={close}
        title={(panel === 'batch' ? '批量修改' : '删除学生') + ' · ' + records.length + ' 人'}
        subtitle={records.map(s => s.name).join('、')}>
        {panel === 'batch'
          ? <div className="people-fields"><label>学籍状态<select value={update.status || ''} onChange={e => setUpdate({ ...update, status: e.target.value as Student['status'] || undefined })}>
            <option value="">保持原状</option>{STATUSES.map(v => <option key={v}>{v}</option>)}</select></label>
            <label>宿舍<select value={update.dorm || ''} onChange={e => setUpdate({ ...update, dorm: e.target.value })}>
              <option value="">保持原状</option>{dorms.map(v => <option key={v}>{v}</option>)}</select></label></div>
          : <><div className="rounded-xl bg-rose-50 p-3 leading-6 text-rose-800">删除后会清除相关考勤、请假、成绩、德育、评语、谈话及家校记录和关联待办，并移除作业、座位与值日中的学生信息。如需保留历史，请改用学籍状态。</div>
            <label className="flex items-center gap-2"><input type="checkbox" checked={agree} onChange={e => setAgree(e.target.checked)} />已核对名单，确认同时清除关联记录</label></>}
        <DialogFooter><Button variant="outline" onClick={close}>取消</Button>
          {panel === 'batch' ? <Button disabled={!update.dorm && !update.status} onClick={() => applyBatch()}>保存修改</Button>
            : <Button variant="destructive" disabled={!agree} onClick={() => applyBatch(true)}>确认删除</Button>}
        </DialogFooter>
      </StudentModal>}
    </div>
  )
}

