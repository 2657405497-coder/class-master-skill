import CarePanel from './CarePanel'
import {writeForm} from '@/lib/reuse'
import {draftCode} from '@/lib/drafts'
import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { BookOpen, CalendarCheck, Check, Eye, EyeOff, Home, MessageCircle, MessagesSquare, Pencil, Phone, Plus, Search, Trash2, User } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { DialogFooter } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { StudentModal } from '@/components/StudentPanels'
import { TALK_GUIDES, type TalkGuide } from '@/lib/content'
import { today, uid, useStore } from '@/lib/store'
import { followId, maskedPhone, updateFollowUp } from '@/lib/studentRecords'
import type { ContactRecord, Student, TalkRecord } from '@/lib/data'
import '@/pages/student.css'

type RecordItem = ContactRecord | TalkRecord
const methods = { 电话: Phone, 微信: MessageCircle, 家访: Home, 面谈: User }
const moods = ['良好', '平稳', '需关注']
const isTalk = (item: RecordItem): item is TalkRecord => 'mood' in item

function newRecord(talk: boolean, studentId: string, guide?: TalkGuide): RecordItem {
  const base = { studentId, id: '', date: today(), content: '', followUp: '' }
  if (!talk) return { ...base, method: '电话' }
  return {
    ...base, topic: guide?.scenario || '', mood: '平稳',
    content: guide ? '谈话提纲 · ' + guide.outline.join('；') : '', followUp: guide?.followUp.join('；') || '',
  }
}

function ParentInfo({ student }: { student: Student }) {
  const [show, reveal] = useState(false)
  return (
    <div className="journal-parent">
      <span>家长 {show ? [student.parentName, student.parentPhone].filter(Boolean).join(' ') || '未登记' : maskedPhone(student.parentPhone)}</span>
      {(student.parentName || student.parentPhone) && <button type="button" aria-label={show ? '隐藏家长信息' : '查看家长信息'} onClick={() => reveal(!show)}>
        {show ? <EyeOff size={15} /> : <Eye size={15} />}
      </button>}
    </div>
  )
}

function EditRecord({ initial, close }: { initial: RecordItem; close: () => void }) {
  const { data, setData, studentById } = useStore()
  const [item, change] = useState(initial)
  const current = data.todos.find(t => t.id === followId(initial))
  const [due, setDue] = useState(current?.date || '')
  const [error, warn] = useState('')
  const student = studentById(item.studentId)
  const talk = isTalk(item)
  const reuse=talk?(item.reuse??{log:false,report:false,comment:false,form:false}):null
  const linked=Object.values(data.docDrafts||{}).find(d=>d.form===draftCode(talk?25:26)&&d.sourceId===item.id)
  const [replaceDraft,overwrite]=useState(false)
  const shouldWrite=talk?reuse?.form:item.writeForm
  function submit() {
    if (!student || !item.date) return warn('请先选择学生和日期。')
    if (isTalk(item) ? !item.topic.trim() : !item.content.trim()) return warn(talk ? '请填写谈话主题。' : '请填写沟通内容。')
    if (due && due < item.date) return warn('跟进日期不能早于本次记录。')
    if (current && !due && !confirm('清空跟进日期将同时移除对应的工作日志待办，是否继续？')) return
    if (isTalk(item)&&(item.reuse?.report||item.reuse?.comment)&&!item.summary?.trim())return warn('请填写允许引用的摘要，不会使用原始谈话内容。')
    if (item.studentId!==initial.studentId&&linked?.edited&&!replaceDraft)return warn('文书草稿已单独编辑。请先核对原记录，不能直接更换学生。')
    if(initial.id&&item.studentId!==initial.studentId&&(linked||initial.outcome))return warn('该记录已关联学生材料，请新建记录，避免把原资料移给其他学生。')
    const saved = { ...item, id: item.id || uid(), content: item.content.trim(), followUp: item.followUp.trim() }
    setData(prev => {
      const docDrafts=shouldWrite?writeForm(prev,saved,uid(),replaceDraft):prev.docDrafts
      const todos = updateFollowUp(prev.todos, saved, due, student.name)
      if (isTalk(saved)) {
        return { ...prev, todos, docDrafts, talks: item.id ? prev.talks.map(t => t.id === item.id ? saved : t) : [saved, ...prev.talks] }
      }
      return { ...prev, todos, docDrafts, contacts: item.id ? prev.contacts.map(t => t.id === item.id ? saved : t) : [saved, ...prev.contacts] }
    })
    close()
  }
  return (
    <StudentModal onClose={close} lock title={(item.id ? '编辑' : '新增') + (talk ? '谈心谈话' : '家校沟通') + '记录'}
      subtitle="可选填跟进日期，自动在工作日志中生成一条待办。">
      <form autoComplete="off" className="grid min-w-0 gap-4" onSubmit={e => { e.preventDefault(); submit() }}>
        <div className="people-fields">
          <label className="col-span-2">学生 *
            <select required value={item.studentId} onChange={e => change({ ...item, studentId: e.target.value })}>
              <option value="">选择学生</option>{data.students.map(s => <option value={s.id} key={s.id}>{s.name} {s.studentNo}</option>)}
            </select>
          </label>
          {!talk && student && <div className="col-span-2 -mt-2"><ParentInfo key={student.id} student={student} /></div>}
          <label>日期 *<Input type="date" required value={item.date} onChange={e => change({ ...item, date: e.target.value })} /></label>
          {isTalk(item)
            ? <label>学生状态<select value={item.mood} onChange={e => change({ ...item, mood: e.target.value as TalkRecord['mood'] })}>
              {moods.map(m => <option key={m}>{m}</option>)}</select></label>
            : <label>沟通方式<select value={item.method} onChange={e => change({ ...item, method: e.target.value as ContactRecord['method'] })}>
              {Object.keys(methods).map(m => <option key={m}>{m}</option>)}</select></label>}
          {isTalk(item) && <label className="col-span-2">谈话主题 *<Input required value={item.topic} placeholder="如近期学习状态" onChange={e => change({ ...item, topic: e.target.value })} /></label>}
          <label className="col-span-2">{talk ? '谈话摘要' : '沟通内容 *'}
            <Textarea required={!talk} rows={4} value={item.content} onChange={e => change({ ...item, content: e.target.value })}
              placeholder={talk ? '谈话要点、学生反馈和约定' : '主要情况、家长反馈和沟通结论'} />
          </label>
          <label className="col-span-2">跟进计划<Textarea rows={2} value={item.followUp} placeholder="记录下一步要做什么"
            onChange={e => change({ ...item, followUp: e.target.value })} /></label>
          {item.id&&<label className="col-span-2">回访结果（仅教师可见）<Textarea value={item.outcome||''} placeholder="与上次约定对照，记下本次结果。调整下方日期可改期。" maxLength={800} onChange={e=>change({...item,outcome:e.target.value})}/></label>}
          <label className="col-span-2">跟进日期（可选）<Input type="date" value={due} min={item.date} onChange={e => setDue(e.target.value)} /></label>
        </div>
        <div className="cm-soft cm-reuse">
          <b>一次记录，多处使用</b>
          <p>保存后进入学生档案。跟进日期会同步到工作待办。其他用途由你选择。</p>
          <label className="cm-check"><input type="checkbox" checked={!!shouldWrite} onChange={e=>change(isTalk(item)?{...item,reuse:{...reuse!,form:e.target.checked}}:{...item,writeForm:e.target.checked})}/>生成本机{talk?'谈话':'家校联系'}文书草稿</label>
          {linked?.edited&&shouldWrite&&<label className="cm-check"><input type="checkbox" checked={replaceDraft} onChange={e=>overwrite(e.target.checked)}/>已有手动修改，勾选才更新原草稿并保留上一版</label>}
          {linked&&!shouldWrite&&<p>已有草稿将保留，不再同步。可在文书库单独删除。</p>}
          {isTalk(item)&&reuse&&<>
            <div className="cm-row">{([['log','工作日志'],['report','班级报告'],['comment','个人评语素材']] as const).map(([k,title])=>
              <label key={k} className="cm-check"><input type="checkbox" checked={reuse[k]} onChange={e=>change({...item,reuse:{...reuse,[k]:e.target.checked}})}/>{title}</label>)}</div>
            {(reuse.report||reuse.comment||reuse.log)&&<label>可引用摘要 · 班报和评语不自动引用谈话原文
              <Textarea value={item.summary||''} onChange={e=>change({...item,summary:e.target.value})} placeholder="只填写适合使用的内容，不写姓名、病情或家庭隐私" maxLength={260} rows={2}/></label>}
          </>}
        </div>
        {error && <p role="alert" className="text-rose-700">{error}</p>}
        <DialogFooter><Button type="button" variant="outline" onClick={close}>取消</Button>
          <Button type="submit">{due ? current ? '保存并同步待办' : '保存并加入待办' : '保存记录'}</Button></DialogFooter>
      </form>
    </StudentModal>
  )
}

export default function ContactJournal({ talk = false }: { talk?: boolean }) {
  const { data, studentById, setData } = useStore()
  const [params, setParams] = useSearchParams()
  const sid = params.get('student') || ''
  const [editing, setEditing] = useState<RecordItem | null>(null)
  const [guide, setGuide] = useState<TalkGuide | null>(null)
  const [kw, search] = useState('')
  const [filter, setFilter] = useState('')
  const [month, setMonth] = useState('')
  const [pending, setPending] = useState(false)
  const [hidden, hide] = useState(false)
  const tasks = new Map(data.todos.map(task => [task.id, task]))
  const journal: RecordItem[] = talk ? data.talks : data.contacts
  const sorted = [...journal].sort((a, b) => b.date.localeCompare(a.date))
  const latest = new Map([...sorted].reverse().map(item => [item.studentId, item]))
  const watch = Array.from(latest.values()).filter(r => isTalk(r) && r.mood === '需关注').length
  const waiting = (record: RecordItem) => tasks.get(followId(record))?.done === false
  const filtered = sorted.filter(r => {
    const s = studentById(r.studentId)
    const label = isTalk(r) ? r.mood : r.method
    return (!sid || sid === r.studentId) && (!month || r.date.startsWith(month)) &&
      (!filter || label === filter) && (!pending || waiting(r)) &&
      [s?.name, s?.studentNo, isTalk(r) ? r.topic : '', r.content, r.followUp].join(' ').toLowerCase().includes(kw.trim().toLowerCase())
  })
  const restricted = Boolean(sid || kw || month || pending || filter)
  const student = studentById(sid)
  const requested = journal.find(r=>r.id===params.get('follow')&&r.studentId===sid)
  const active = editing ?? requested ?? (params.get('new') === '1' ? newRecord(talk, sid) : null)
  function close() {
    setEditing(null)
    if (params.get('new') === '1'||requested) setParams(sid ? { student: sid } : {}, { replace: true })
  }
  function reset() {
    search(''); setFilter(''); setMonth(''); setPending(false); setParams({}, { replace: true })
  }
  function remove(record: RecordItem) {
    const task = followId(record)
    const associated=Object.values(data.docDrafts||{}).some(d=>d.sourceId===record.id)
    if (!confirm('删除这条' + (talk ? '谈话' : '沟通') + '记录' + (associated?'和关联的文书草稿':'') + (tasks.has(task) ? '和关联的工作日志待办' : '') + '？')) return
    setData(prev => ({
      ...prev, todos: prev.todos.filter(t => t.id !== task),
      docDrafts:Object.fromEntries(Object.entries(prev.docDrafts||{}).filter(([,d])=>d.sourceId!==record.id)),
      ...(talk ? { talks: prev.talks.filter(t => t.id !== record.id) } : { contacts: prev.contacts.filter(t => t.id !== record.id) }),
    }))
  }
  return (
    <div className="people">
      <header className="people-header">
        <div><h1>{talk ? '谈心谈话' : '家校沟通'}</h1>
          <p>累计 {journal.length} 次 · 涉及 {latest.size} 名学生{talk && watch > 0 && ' · 最近一次谈话需关注 ' + watch + ' 人'}</p></div>
        <div className="people-actions">
          <Button variant="outline" onClick={() => hide(!hidden)}>{hidden ? <Eye /> : <EyeOff />}{hidden ? '显示内容' : '隐藏内容'}</Button>
          <Button disabled={!data.students.length} onClick={() => setEditing(newRecord(talk, sid))}><Plus />{talk ? '新增谈话' : '新增沟通'}</Button>
        </div>
      </header>
      {talk&&<CarePanel/>}
      {talk && <details className="people-card journal-guides">
        <summary><BookOpen size={16} />谈话提纲库 <small>{TALK_GUIDES.length} 个场景</small></summary>
        <div>{TALK_GUIDES.map(g => <Button key={g.id} variant="outline" size="sm" onClick={() => setGuide(g)}>{g.scenario}</Button>)}</div>
      </details>}
      <section className="people-card">
        <div className="people-toolbar">
          <label className="people-search"><Search size={16} /><Input type="search" aria-label="搜索记录" placeholder="姓名、学号或记录内容" value={kw} onChange={e => search(e.target.value)} /></label>
          <select aria-label={talk ? '按状态筛选' : '按沟通方式筛选'} value={filter} onChange={e => setFilter(e.target.value)}>
            <option value="">{talk ? '全部状态' : '全部方式'}</option>{(talk ? moods : Object.keys(methods)).map(v => <option key={v}>{v}</option>)}
          </select>
          <Input type="month" aria-label="按月份筛选" className="journal-month" value={month} onChange={e => setMonth(e.target.value)} />
          <Button variant="outline" className="journal-pending" aria-pressed={pending} onClick={() => setPending(!pending)}>
            <CalendarCheck />待跟进 {journal.filter(waiting).length}</Button>
        </div>
        {restricted && <div className="people-selection">
          <b>{sid && (student?.name || '指定学生') + ' · '}匹配 {filtered.length} 条记录</b><button onClick={reset}>重置筛选</button>
          {student && <Link to={'/students?student=' + encodeURIComponent(sid)}>返回个人档案</Link>}
        </div>}
        {!filtered.length && <div className="people-empty">
          {talk ? <MessagesSquare /> : <Phone />}
          <b>{restricted ? '暂无匹配记录' : talk ? '还没有谈话记录' : '还没有沟通记录'}</b>
          {restricted ? <Button variant="outline" onClick={reset}>查看全部</Button> : !data.students.length
            ? <Link to="/students">先添加学生</Link> : <span>记录后，可设置日期提醒自己回访。</span>}
        </div>}
        {filtered.map(r => {
          const s = studentById(r.studentId)
          const Icon = isTalk(r) ? MessagesSquare : methods[r.method] || Phone
          const task = tasks.get(followId(r))
          const draft=Object.entries(data.docDrafts||{}).find(([,d])=>d.form===draftCode(talk?25:26)&&d.sourceId===r.id)
          return <article key={r.id} className="journal-item">
            <span className="journal-icon"><Icon size={18} /></span>
            <div className="min-w-0 flex-1">
              <div className="journal-title">
                {s ? <Link to={'/students?student=' + encodeURIComponent(s.id)}>{s.name}</Link> : '学生已移除'}
                {!hidden && <span className="person-pill" data-green={isTalk(r) && r.mood === '良好'} data-warn={isTalk(r) && r.mood === '需关注'}>{isTalk(r) ? r.mood : r.method}</span>}
                <small>{r.date}</small>
                <div className="person-tools">
                  <button onClick={() => setEditing(r)} aria-label="编辑记录" title="编辑"><Pencil size={15} /></button>
                  <button onClick={() => remove(r)} aria-label="删除记录" title="删除"><Trash2 size={15} /></button>
                </div>
              </div>
              {!hidden && <>
                {isTalk(r) ? <h3>{r.topic}</h3> : s && <ParentInfo student={s} />}
                {r.content && <p className="whitespace-pre-wrap leading-6">{r.content}</p>}
                {r.outcome&&<p className="mt-2 whitespace-pre-wrap">回访结果 · {r.outcome}</p>}
                {r.followUp && <p className="mt-2 whitespace-pre-wrap text-[#197664]">跟进 · {r.followUp}</p>}
              </>}
              {!hidden&&<div className="cm-row">
                {draft&&<Link className="cm-link" to={'/docs?form='+(talk?25:26)+'&draft='+draft[0]}>查看文书草稿</Link>}
                {isTalk(r)&&r.reuse?.log&&<Link className="cm-link" to="/todo">工作日志</Link>}
                {isTalk(r)&&r.reuse?.report&&<Link className="cm-link" to="/reports">班级报告</Link>}
                {isTalk(r)&&r.reuse?.comment&&<Link className="cm-link" to="/comments">评语素材</Link>}
                {isTalk(r)&&<Link className="cm-link" to={'/parents?new=1&student='+encodeURIComponent(r.studentId)}>记录家校回访</Link>}
              </div>}
              {task && <button className="journal-task" data-overdue={!task.done && task.date < today()} aria-pressed={task.done}
                onClick={() => setData(prev => ({ ...prev, todos: prev.todos.map(t => t.id === task.id ? { ...t, done: !t.done } : t) }))}>
                {task.done ? <Check size={15} /> : <CalendarCheck size={15} />}
                {task.date} {task.done ? '已跟进 · 撤销' : task.date < today() ? '已逾期 · 标记完成' : '待跟进 · 标记完成'}
              </button>}
            </div>
          </article>
        })}
      </section>
      {active && <EditRecord key={active.id || sid} initial={active} close={close} />}
      {guide && <StudentModal title={guide.scenario} subtitle="谈话提纲与跟进建议" onClose={() => setGuide(null)}>
        <ol className="list-decimal space-y-1 pl-5 leading-6">{guide.outline.map((line, i) => <li key={i}>{line}</li>)}</ol>
        <h3 className="font-semibold">参考话术</h3>
        <div className="people-preview space-y-2">{guide.scripts.map((line, i) =>
          <p key={i}>{line}</p>)}</div>
        <h3 className="font-semibold">跟进建议</h3>
        <ul className="list-disc space-y-1 pl-5">{guide.followUp.map((line, i) => <li key={i}>{line}</li>)}</ul>
        <DialogFooter><Button disabled={!data.students.length} onClick={() => { setEditing(newRecord(true, sid, guide)); setGuide(null) }}>按此提纲新增谈话</Button></DialogFooter>
      </StudentModal>}
    </div>
  )
}


