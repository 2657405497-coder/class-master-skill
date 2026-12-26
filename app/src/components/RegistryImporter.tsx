import { useEffect, useMemo, useRef, useState } from 'react'
import {
  AlertCircle, ArrowLeft, Check, ChevronDown, ChevronLeft, ChevronRight, ClipboardPaste,
  Download, FileSpreadsheet, FolderOpen, GraduationCap, LoaderCircle, Merge, Settings2, ShieldCheck, Upload,
} from 'lucide-react'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { useStore, uid } from '@/lib/store'
import { downloadBlob } from '@/lib/gradeView'
import { CLASS_NAME, type Student } from '@/lib/data'
import {
  applyRegistry, blockedRegistryHeader, detectRegistry, isSchoolHeader, parseRegistryText,
  planRegistry, registryClasses, registryFields, registryTemplate, schoolHeaders, schoolTemplate,
  type RegistryField, type RegistryMap, type RegistrySheet,
} from '@/lib/registry'
import './registry.css'

type Props = { onClose: () => void; onAdded: (count: number) => void }
type Book = { sheets: RegistrySheet[]; fileName: string; index: number }
type Plan = ReturnType<typeof planRegistry>
const mb = 1024 * 1024
const shorten = (s: string, n = 32) => s.length > n ? s.slice(0, n) + '…' : s
const safeLabel = (s: string) => shorten(s.replace(/\d{7,}/g, '••••'))
const hide = (s?: string) => !s ? '—' : s.length <= 4 ? '••••' : '••••' + s.slice(-4)
const numberLabel = (s: string) => s.length >= 14 ? hide(s) : s
const contactLabel = (s: string) => s ? safeLabel(s).slice(0, 1) + '＊＊' : '—'
const schoolTitles: Partial<Record<RegistryField, string>> = {
  phone: '学生联系电话', parentName: '家庭联系人姓名', parentPhone: '家庭联系人电话', className: '来源班级',
}

function letter(index: number) {
  let out = ''
  for (let n = index + 1; n; n = Math.floor((n - 1) / 26)) out = String.fromCharCode((n - 1) % 26 + 65) + out
  return out
}

function SelectFile({ onRead, onClose, paste, setPaste }: {
  onRead: (book: Book) => void; onClose: () => void
  paste: string; setPaste: (v: string) => void
}) {
  const input = useRef<HTMLInputElement>(null)
  const [textMode, setTextMode] = useState(!!paste)
  const [dragging, setDragging] = useState(false)
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const operation = useRef<AbortController | null>(null)
  useEffect(() => () => operation.current?.abort(), [])

  function readText(text: string, name: string) {
    try {
      if (text.length > 2 * mb) throw Error('粘贴内容过长，请按班级拆分后再导入。')
      const rows = parseRegistryText(text)
      if (!rows.length) throw Error('没有可读取的学生信息。')
      onRead({ fileName: name, sheets: [{ name: '学生名单', rows, formulas: false }], index: 0 })
    } catch (e) { setError(e instanceof Error ? e.message : '请检查名单格式。') }
  }

  async function load(file: File) {
    if (busy) return
    const excel = /\.xlsx?$/i.test(file.name)
    if (!excel && !/\.(csv|txt|tsv)$/i.test(file.name)) return setError('请选择 Excel、CSV 或制表符分隔的文本文件。')
    const limit = excel ? 20 : 2
    if (file.size > limit * mb) return setError('文件过大，请控制在 ' + limit + ' MB 以内。')
    const controller = new AbortController()
    operation.current = controller
    setError('')
    setBusy('正在本机读取学籍表…')
    try {
      const buffer = await file.arrayBuffer()
      if (controller.signal.aborted) return
      if (!excel) {
        let text = new TextDecoder().decode(buffer)
        if (text.includes('\uFFFD')) text = new TextDecoder('gb18030', { fatal: true }).decode(buffer)
        readText(text, file.name)
        return
      }
      const result = await new Promise<{ sheets?: RegistrySheet[]; error?: string }>((resolve, reject) => {
        const worker = new Worker(new URL('../lib/readRegistry.worker.ts', import.meta.url), { type: 'module' })
        const timeout = setTimeout(() => resolve({ error: '读取超时，请只保留学籍数据区域后重试。' }), 30000)
        controller.signal.addEventListener('abort', () => {
          clearTimeout(timeout)
          worker.terminate()
          resolve({})
        }, { once: true })
        worker.onmessage = e => resolve(e.data)
        worker.onerror = () => reject(Error())
        worker.postMessage(buffer, [buffer])
      })
      if (controller.signal.aborted) return
      if (!result.sheets?.length) return setError(result.error || '没有找到可读取的工作表。')
      // Prefer a populated full-time registry to cover pages and auxiliary lists.
      let index = -1
      for (const [i, sheet] of result.sheets.entries()) {
        const { header, map } = detectRegistry(sheet.rows)
        if (header < 0 || (map.name ?? -1) < 0 || header + 1 >= sheet.rows.length) continue
        if (isSchoolHeader(sheet.rows[header])) { index = i; break }
        if (index < 0) index = i
      }
      onRead({ fileName: file.name, sheets: result.sheets, index: Math.max(0, index) })
    } catch {
      if (!controller.signal.aborted) setError('读取失败，请检查文件是否损坏或加密，或另存为 .xlsx 后重试。')
    } finally {
      if (!controller.signal.aborted) setBusy('')
      controller.abort()
    }
  }

  async function template(school: boolean) {
    setError('')
    setBusy('正在准备模板…')
    try {
      if (school) downloadBlob(await schoolTemplate(), '全日制学籍信息批量导入模板（工作台表头版）')
      else downloadBlob(await registryTemplate(), '学生学籍导入模板')
    }
    catch { setError('模板生成失败，请重试。') }
    finally { setBusy('') }
  }

  return <>
    <div className="ri-body">
      <div className="ri-actions">
        <div className="ri-toggle">
          <button aria-pressed={!textMode} disabled={!!busy} onClick={() => { setTextMode(false); setError('') }}><FileSpreadsheet />上传表格</button>
          <button aria-pressed={textMode} disabled={!!busy} onClick={() => { setTextMode(true); setError('') }}><ClipboardPaste />粘贴名单</button>
        </div>
        <button className="ri-link" disabled={!!busy} onClick={() => template(false)}><Download />下载学籍模板</button>
      </div>
      <input type="file" hidden ref={input} aria-label="选择学籍文件" accept=".xlsx,.xls,.csv,.txt,.tsv"
        onChange={e => { const file = e.target.files?.[0]; e.target.value = ''; if (file) void load(file) }} />
      {busy ? <div className="ri-drop" role="status"><LoaderCircle className="animate-spin" />{busy}</div>
        : textMode ? <div className="ri-paste">
          <textarea value={paste} aria-label="学籍名单" rows={6} autoComplete="off" spellCheck={false}
            onChange={e => { setPaste(e.target.value); setError('') }}
            placeholder={'请从 Excel 中连同表头一起复制，再粘贴到这里。\n姓名　性别　学号　班级　宿舍'} />
          <button className="ri-primary" disabled={!paste.trim()} onClick={() => readText(paste, '粘贴的名单')}>预览名单<ChevronRight /></button>
        </div> : <div className="ri-drop" data-drag={dragging}
          onDragOver={e => { e.preventDefault(); setDragging(true) }}
          onDragLeave={e => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDragging(false) }}
          onDrop={e => {
            e.preventDefault(); setDragging(false)
            if (e.dataTransfer.files.length !== 1) return setError('请一次选择一份学籍表。')
            void load(e.dataTransfer.files[0])
          }}>
          <span><FolderOpen size={29} /></span>
          <strong>把全日制学籍表或通用名单拖到这里</strong>
          <p>支持 .xlsx、.xls（20 MB 以内）和 CSV（2 MB 以内）</p>
          <button className="ri-primary" onClick={() => input.current?.click()}><Upload />选择学籍表</button>
        </div>}
      {error && <p role="alert" className="ri-alert"><AlertCircle />{error}</p>}
      <section className="ri-template">
        <GraduationCap size={23} />
        <div><strong>全日制学籍信息批量导入模板</strong>
          <p>可直接使用学校的「学籍信息录入表」。工作台提供 {schoolHeaders.length} 列空白表头，正式上报请用学校原件。</p>
        </div>
        <button className="ri-secondary" disabled={!!busy} onClick={() => template(true)}><Download />下载全日制模板</button>
      </section>
      <div className="ri-intro">
        <p>同一教学班有多个学籍班级时，可在下一步合并。建议保留姓名和学号。</p>
        <p>证件号、银行卡号和家庭收入等列不会导入。核对确认后才保存学生档案。</p>
      </div>
    </div>
    <footer className="ri-foot"><small><ShieldCheck />仅在本机处理</small><button className="ri-secondary" onClick={onClose}>取消</button></footer>
  </>
}

function Mapping({ rows, header, map, change }: {
  rows: string[][]; header: number; map: RegistryMap
  change: (header: number, map: RegistryMap) => void
}) {
  const width = rows.reduce((n, row) => Math.max(n, row.length), 0)
  const head = rows[header] ?? []
  const school = isSchoolHeader(head)
  const columns = Array.from({ length: width }, (_, i) => [i, letter(i) + ' · ' + (header < 0 ? '第 ' + (i + 1) + ' 列' : safeLabel(head[i] || '空列')), blockedRegistryHeader(head[i] ?? '')] as const)
  return <div className="ri-map">
    <label className="ri-header">表头行
      <select aria-label="表头行" value={header} onChange={e => {
        const h = Number(e.target.value)
        change(h, detectRegistry(rows, h).map)
      }}>
        <option value={-1}>无表头，按列位置匹配</option>
        {rows.map((row, i) => row.length ? <option key={i} value={i}>第 {i + 1} 行{header === i && '（当前表头）'}</option> : null)}
      </select>
    </label>
    {registryFields.map(([field, title]) => <label key={field}>{school ? schoolTitles[field] ?? title : title}
      <select aria-label={(school ? schoolTitles[field] ?? title : title) + '列'} value={map[field] ?? -1} onChange={e => change(header, { ...map, [field]: Number(e.target.value) })}>
        <option value={-1}>不导入</option>
        {columns.map(([col, label, blocked]) => <option disabled={blocked} value={col} key={col}>{label}{blocked ? '（不导入）' : ''}</option>)}
      </select>
    </label>)}
  </div>
}

function SourceColumns({ head, header, map }: { head: string[]; header: number; map: RegistryMap }) {
  const [expanded, expand] = useState(false)
  const assignments = new Map<number, string>()
  for (const [field, title] of registryFields) {
    const col = map[field]
    if (col !== undefined && col >= 0 && !blockedRegistryHeader(head[col] ?? '')) {
      assignments.set(col, schoolTitles[field] ?? title)
    }
  }
  return <section className="ri-summary-source">
    <div className="ri-actions">
      <div><GraduationCap size={20} /><strong>全日制学籍表</strong>
        <span>第 {header + 1} 行表头 · 共 {head.length} 列，匹配 {assignments.size} 列</span>
      </div>
      <button className="ri-link" aria-expanded={expanded} onClick={() => expand(!expanded)}>
        原表列对照<ChevronDown />
      </button>
    </div>
    {expanded && <div className="ri-source-list">
      <p>星号表示原表必填项。这里只列出表头与对应字段，未匹配的列不会保存。</p>
      <dl>{head.map((title, col) => <div key={col} data-matched={assignments.has(col)}>
        <dt><i>{letter(col)}</i>{safeLabel(title || '空列')}</dt>
        <dd>{assignments.get(col) || (blockedRegistryHeader(title) ? '隐私列，不导入' : '不导入')}</dd>
      </div>)}</dl>
    </div>}
  </section>
}

function ClassGroups({ rows, map, header, classes, merged, selected, choose, disabled, mergeValue }: {
  rows: string[][]; map: RegistryMap; header: number; classes: string[]; merged: boolean
  selected: string; choose: (name: string) => void; disabled: boolean; mergeValue: string
}) {
  const [showAll, setShowAll] = useState(false)
  const groups = useMemo(() => {
    const sources = new Map(classes.map(c => [c, { count: 0, majors: new Set<string>() }]))
    for (let i = header + 1; i < rows.length; i++) {
      const source = sources.get(rows[i][map.className ?? -1]?.trim())
      if (!source || !rows[i][map.name ?? -1]?.trim()) continue
      source.count++
      const major = rows[i][map.major ?? -1]?.trim()
      if (major) source.majors.add(safeLabel(major))
    }
    return Array.from(sources, ([name, { count, majors }]) => ({ name, count, majors: Array.from(majors) }))
  }, [rows, header, map, classes])
  const collapsed = !showAll && groups.length > 6
  const visible = collapsed ? groups.slice(0, 3) : groups
  return <section className="ri-groups" aria-label="原表班级分布">
    <div className="ri-actions">
      <div><strong>{classes.length} 个来源班级</strong><span>原表共 {groups.reduce((n, g) => n + g.count, 0)} 条有姓名的记录</span></div>
      <button type="button" className="ri-merge" aria-pressed={merged} disabled={disabled}
        onClick={() => choose(merged ? '' : mergeValue)}><Merge />合并全部班级</button>
    </div>
    <div className="ri-class-list">
      {visible.map(({ name, count, majors }) => <button type="button" key={name} disabled={disabled}
        aria-pressed={selected === name} data-included={merged} onClick={() => choose(name)}>
        <span>{safeLabel(name)}</span><b>{count} 人</b>
        {!!majors.length && <small>{majors.join('、')}</small>}
      </button>)}
    </div>
    {groups.length > 6 && <button className="ri-link" onClick={() => setShowAll(!showAll)}>{collapsed ? '展开全部班级' : '收起班级列表'}</button>}
  </section>
}

function Preview({ plan, students, school }: { plan: Plan; students: Student[]; school: boolean }) {
  const [page, move] = useState(0)
  const [showIssues, show] = useState(false)
  const existing = useMemo(() => new Map(students.map(s => [s.id, s])), [students])
  const count = plan.added.length + plan.updated.length
  const issues = plan.issues.length > 0 && (showIssues || count === 0)
  const pages = Math.ceil((issues ? plan.issues.length : count) / 30)
  const current = Math.min(page, pages - 1), start = current * 30
  if (!count && !plan.issues.length) return <p className="ri-note">{plan.skipped ? '名册中已有这些学生，无需重复添加。' : '没有可导入的学生，请核对所选工作表与列。'}</p>
  const entries = [...plan.added, ...plan.updated]
  return <div>
    <div className="ri-actions">
      <div className="ri-tabs">
        <button aria-pressed={!issues} disabled={!count} onClick={() => { show(false); move(0) }}>待导入 {count}</button>
        {plan.issues.length > 0 && <button className="ri-problems" aria-pressed={issues} onClick={() => { show(true); move(0) }}>问题行 {plan.issues.length}</button>}
      </div>
      {pages > 1 && <div className="ri-pager">
        <button aria-label="上一页" disabled={current <= 0} onClick={() => move(current - 1)}><ChevronLeft /></button>
        {current + 1} / {pages}
        <button aria-label="下一页" disabled={current + 1 >= pages} onClick={() => move(current + 1)}><ChevronRight /></button>
      </div>}
    </div>
    <div className="ri-table" key={String(issues) + current}>
      {issues ? <table><thead><tr><th>原表行号</th><th>跳过原因</th></tr></thead>
        <tbody>{plan.issues.slice(start, start + 30).map((item, i) => <tr key={i}><td>第 {item.row + 1} 行</td><td>{item.message}</td></tr>)}</tbody></table>
        : <table className={school ? 'ri-school-table' : undefined}><thead><tr>
          <th>姓名</th><th>学号</th>
          {school ? <><th>所学专业</th><th>来源班级</th><th>家庭联系人</th></>
            : <><th>学籍号</th><th>性别</th><th>宿舍</th><th>学籍状态</th></>}
          <th>处理</th></tr></thead>
          <tbody>{entries.slice(start, start + 30).map((s, i) => {
            const updated = plan.updated[start + i - plan.added.length]
            const old = updated && existing.get(updated.id)
            const changes = old ? registryFields.filter(([key]) => key === 'className'
              ? updated.sourceClass !== old.sourceClass : updated[key] !== old[key])
              .map(([key, title]) => school ? schoolTitles[key] ?? title : title) : []
            return <tr key={i}>
              <td>{s.name}{school && <small>{s.gender || '—'}</small>}</td><td>{numberLabel(s.studentNo)}</td>
              {school ? <>
                <td>{safeLabel(s.major || '—')}{s.level && <small>{safeLabel(s.level)}</small>}</td>
                <td>{safeLabel(s.sourceClass || '—')}</td>
                <td>{contactLabel(s.parentName)}<small>{hide(s.parentPhone)}</small></td>
              </> : <><td>{hide(s.schoolNo)}</td>
                <td>{s.gender || '—'}</td><td>{s.dorm || '—'}</td><td>{s.status}</td></>}
              <td>{changes.length > 3
                ? <details><summary>补全 {changes.length} 项</summary>{changes.join('、')}</details>
                : <b>{old ? '补全 ' + changes.join('、') : '新增'}</b>}</td>
            </tr>
          })}</tbody></table>}
    </div>
  </div>
}

function Review({ book, chooseSheet, back, onAdded, onClose }: Props & {
  book: Book; chooseSheet: (index: number) => void; back: () => void
}) {
  const { data, setData, state } = useStore()
  const [original, refresh] = useState(data)
  const [pending, commit] = useState(0)
  const delivered = useRef(false)
  const { rows, formulas } = book.sheets[book.index]
  const [layout, setLayout] = useState(() => detectRegistry(rows))
  const { map, header } = layout
  const [manual, adjust] = useState(header < 0 || (map.name ?? -1) < 0)
  const [fill, supplement] = useState(false)
  const [onlyFill, restrict] = useState(false)
  const [chosen, choose] = useState('')
  const [typed, rename] = useState<string | null>(null)
  const [accepted, accept] = useState(false)
  const classes = useMemo(() => registryClasses(rows, header, map), [rows, header, map])
  const school = isSchoolHeader(rows[header] ?? [])
  const mergeValue = useMemo(() => {
    let key = '__merge_all__'
    while (classes.includes(key)) key += '_'
    return key
  }, [classes])
  const merged = classes.length > 1 && chosen === mergeValue
  const selected = classes.length === 1 ? classes[0] : merged ? '' : chosen
  const pendingChoice = classes.length > 1 && !chosen
  const fullPlan = useMemo(() => planRegistry(rows, header, map, original.students, {
    className: selected, fill, allClasses: merged,
  }), [rows, header, map, original.students, selected, fill, merged])
  const plan: Plan = fill && onlyFill ? { ...fullPlan, added: [], temporary: 0 } : fullPlan
  const omitted = fullPlan.added.length - plan.added.length
  const stale = !pending && (data.students !== original.students || data.classInfo.className !== original.classInfo.className)
  const initial = !original.students.length && (!original.classInfo.className || original.classInfo.className === CLASS_NAME)
  const destination = initial ? typed ?? selected.slice(0, 60) : original.classInfo.className
  const mismatch = !initial && (merged || (!!selected && selected !== destination))
  const missingName = initial && merged && !destination.trim()
  const count = plan.added.length + plan.updated.length
  const locked = !!pending || stale || !!plan.error || !count || state !== 'ready' || (mismatch && !accepted) || missingName || pendingChoice
  const mapped = registryFields.filter(([field]) => (map[field] ?? -1) >= 0)

  useEffect(() => {
    // Closing the dialog changes the URL in a transition. The parent can render
    // again with a new callback while the old query string is still active.
    if (pending && state === 'ready' && !delivered.current) {
      delivered.current = true
      onAdded(pending)
    }
  }, [pending, state, onAdded])
  function submit() {
    if (locked) return
    setData(prev => {
      if (prev.students !== original.students || prev.classInfo.className !== original.classInfo.className) return prev
      const students = applyRegistry(prev.students, plan, uid)
      const classInfo = initial && destination.trim() ? { ...prev.classInfo, className: destination.trim() } : prev.classInfo
      commit(count)
      return { ...prev, students, classInfo }
    })
  }
  function changeClass(name: string) {
    choose(name)
    rename(null)
    accept(false)
  }
  return <>
    <div className="ri-body">
      {school && <SourceColumns head={rows[header]} header={header} map={map} />}
      <div className="ri-controls">
        <label>工作表
          <select aria-label="工作表" value={book.index} disabled={!!pending} onChange={e => chooseSheet(Number(e.target.value))}>
            {book.sheets.map((sheet, i) => <option key={i} value={i}>{safeLabel(sheet.name)}</option>)}
          </select>
        </label>
        {!!classes.length && <label>选择班级
          <select aria-label="选择班级" disabled={!!pending || classes.length === 1} value={merged ? mergeValue : selected} onChange={e => changeClass(e.target.value)}>
            {classes.length > 1 && <><option value="">请选择导入范围</option><option value={mergeValue}>合并全部班级</option></>}
            {classes.map(c => <option key={c} value={c}>{safeLabel(c)}</option>)}
          </select>
        </label>}
        {initial ? <label>{merged ? '合并后的班级名称（必填）' : '班级名称'}
          <input aria-label="班级名称" placeholder={merged ? '请输入教学班名称' : CLASS_NAME} maxLength={60}
            required={merged} disabled={!!pending} value={destination} onChange={e => rename(e.target.value)} />
        </label> : <label>导入到<strong>{destination}</strong></label>}
        <button className="ri-secondary" aria-expanded={manual} disabled={!!pending} onClick={() => adjust(!manual)}><Settings2 />调整列<ChevronDown /></button>
      </div>
      {manual ? <Mapping rows={rows} header={header} map={map} change={(h, m) => {
        setLayout({ header: h, map: m })
        changeClass('')
      }} /> : !school && <p className="ri-summary">{header < 0 ? '按列位置匹配' : '表头在第 ' + (header + 1) + ' 行'} · 已识别 {mapped.length} 列 · {mapped.map(([, title]) => title).join('、')}</p>}
      {classes.length > 1 && <ClassGroups {...{ rows, map, header, classes, selected, merged, mergeValue }} choose={changeClass} disabled={!!pending} />}
      {missingName && <p className="ri-note">请填写合并后的教学班名称。每位学生的原班级将保留在个人档案中。</p>}
      {!!original.students.length && !pendingChoice && <div className="ri-options">
        <label className="ri-check">
          <input type="checkbox" checked={fill} disabled={!!pending || stale} onChange={e => { supplement(e.target.checked); restrict(false) }} />
          补全已有学生的空白信息<span>姓名和学籍号匹配时，可将临时学号换成正式学号</span>
        </label>
        {fill && <label className="ri-check">
          <input type="checkbox" checked={onlyFill} disabled={!!pending || stale} onChange={e => restrict(e.target.checked)} />
          仅补全，不新增学生
        </label>}
      </div>}
      {mismatch && <label className="ri-check ri-alert"><input type="checkbox" checked={accepted} disabled={!!pending}
        aria-label={merged ? '确认合并到当前班级' : undefined} onChange={e => accept(e.target.checked)} />
        {merged ? '确认合并到当前班级「' + destination + '」，保留学生原班级。'
          : '表内班名与当前班级不同，确认将「' + safeLabel(selected) + '」导入「' + destination + '」'}</label>}
      {stale && <div className="ri-alert" role="alert"><AlertCircle />班级资料有更新，请重新核对。
        <button className="ri-link" onClick={() => { refresh(data); accept(false); rename(null) }}>按最新名册重新核对</button></div>}
      {pendingChoice ? <p className="ri-note">请先选择一个来源班级。若这些学生同属一个教学班，可点「合并全部班级」。</p>
        : plan.error ? <p className="ri-alert" role="alert"><AlertCircle />{plan.error}</p> : <>
        <div className="ri-totals" role="status">
          <span>新增 <b>{plan.added.length}</b> 人</span>
          <span>补全 <b>{plan.updated.length}</b> 人</span>
          <span>保留原档 <b>{plan.skipped}</b> 人</span>
          {!!omitted && <span>不新增 <b>{omitted}</b> 人</span>}
          {!!plan.excluded && <span>未选班级 <b>{plan.excluded}</b> 行</span>}
        </div>
        {!!omitted && <details className="ri-omitted"><summary>查看本次不新增的 {omitted} 人</summary>
          <ul>{fullPlan.added.map((s, i) => <li key={i}>{s.name} {numberLabel(s.studentNo)}</li>)}</ul>
        </details>}
        {(!!plan.issues.length || !!plan.temporary || formulas) && <div className="ri-alert">
          <AlertCircle /><div>
            {!!plan.issues.length && <p>将跳过 {plan.issues.length} 行，请在「问题行」核对原因。</p>}
            {!!plan.temporary && <p>{plan.temporary} 人使用临时学号，可在学生档案中修改。</p>}
            {formulas && <p>表中含公式，请先在 Excel 重算保存以确保结果正确。</p>}
          </div></div>}
        {!count && omitted && !plan.issues.length ? <p className="ri-note">已开启「仅补全」，已有学生没有可补全的项目。</p>
          : <Preview plan={plan} students={original.students} school={school} key={JSON.stringify([header, chosen, fill, onlyFill])} />}
      </>}
    </div>
    <footer className="ri-foot">
      {pending && state !== 'writing' && state !== 'ready'
        ? <><span role="alert">尚未保存，请关闭后查看工作台提示。</span><button className="ri-secondary" onClick={onClose}>关闭</button></>
        : <><button className="ri-link" disabled={!!pending} onClick={back}><ArrowLeft />上一步</button>
          <button className="ri-primary" disabled={locked} onClick={submit}>
            {state === 'writing' ? '保存中…' : state !== 'ready' ? '请先恢复连接' : <><Check />确认导入 {count} 人</>}
          </button></>}
    </footer>
  </>
}

export default function RegistryImporter({ onClose, onAdded }: Props) {
  const {data,period}=useStore()
  const [book, setBook] = useState<Book | null>(null)
  const [paste, setPaste] = useState('')
  return <Dialog open onOpenChange={open => { if (!open) onClose() }}>
    <DialogContent className="ri-dialog" onInteractOutside={e => e.preventDefault()}>
      <header className="ri-title">
        <span><FileSpreadsheet size={23} /></span>
        <div>
          <DialogTitle>{book ? '核对学籍信息' : '导入学生学籍信息'}</DialogTitle>
          <DialogDescription>{data.classInfo.className} · {period.term} · {book ? safeLabel(book.fileName) + ' · 确认后保存至本机' : '从学校导出的 Excel 建立或补充班级名册。'}</DialogDescription>
        </div>
      </header>
      {book ? <Review key={book.index} book={book} onAdded={onAdded} onClose={onClose} chooseSheet={index => setBook({ ...book, index })} back={() => setBook(null)} />
        : <SelectFile onClose={onClose} onRead={setBook} paste={paste} setPaste={setPaste} />}
    </DialogContent>
  </Dialog>
}
