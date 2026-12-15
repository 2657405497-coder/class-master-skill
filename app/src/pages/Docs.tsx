import { useEffect, useState, useRef } from 'react'
import { useSearchParams } from 'react-router'
import { Search, ArrowUpRight, ChevronLeft, ChevronRight, FileDown, Eye, PenLine, Plus, Trash2, LoaderCircle, Sparkles, Undo2, Check, Copy, Download, ClipboardPaste, ChevronDown, ChevronUp, School, FileCheck2, PencilLine, ChevronsUpDown } from 'lucide-react'
import { Dialog, DialogTitle, DialogContent, DialogDescription, DialogFooter } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { toast } from 'sonner'
import { newDraft, formText, forms, saveDoc, schoolWord, type SchoolDraft, type SchoolForm } from '@/lib/school'
import { polish, type PolishStyle } from '@/lib/polish'
import { localDate } from '@/lib/calendar'
import './docs.css'

const popular=[25,26,28,29,18,27,12,33]
const themes=['全部',...new Set(forms.map(f=>f.category))]
const styles:Record<PolishStyle,string>={record:'正式记录',brief:'简洁表述',friendly:'家校沟通'}
const drafts=new Map<number,SchoolDraft>()
const hasContent=(d:SchoolDraft)=>Boolean(d.teacher.trim()||d.classroom.trim()||d.rows.some(r=>r.some(c=>c.trim())))
// Keep unfinished work in memory only. Leaving the editor for a different route is safe.
const pending=new Set<number>()
function leave(e:BeforeUnloadEvent){e.preventDefault();e.returnValue=true}
function markDraft(id:number,dirty:boolean){
 if(dirty)pending.add(id);else pending.delete(id)
 if(pending.size)window.addEventListener('beforeunload',leave)
 else window.removeEventListener('beforeunload',leave)
}
const titleCode=(id:number)=>String(id).padStart(2,'0')
const previewNames:Record<number,string>={25:'记录谈话内容，明确下次跟进安排。',26:'梳理家长反馈，约定下一步行动。',28:'记录会议要点和任务分工。',29:'从班会目标到学生反馈，留存活动记录。',18:'按走访时间和宿舍号分条登记。',27:'记录会议任务，跟踪落实情况。',12:'从班情分析出发，制定工作目标和实施安排。',33:'回顾学期工作，梳理成果与改进方向。'}
const err=(e:unknown)=>toast.error(e instanceof Error?e.message:'操作未完成，请重试。')
function Paper({form,draft}:{form:SchoolForm;draft:SchoolDraft}){
  const host=useRef<HTMLDivElement>(null)
  const [phase,status]=useState('busy')
  useEffect(()=>{
    let stale=false,observer:ResizeObserver|undefined
    const node=host.current!
    async function render(){
      const [{renderAsync},file]=await Promise.all([import('docx-preview'),schoolWord(form,draft)])
      if(stale)return
      const paper=document.createElement('div')
      paper.className='paper-page'
      await renderAsync(file,paper,undefined,{className:'schoolpage',inWrapper:true,useBase64URL:true,renderAltChunks:false,renderComments:false,ignoreLastRenderedPageBreak:true,renderHeaders:true,renderFooters:true,ignoreHeight:false})
      if(stale)return
      node.replaceChildren(paper)
      const resize=()=>{
        const first=paper.querySelector<HTMLElement>('section.schoolpage')
        if(first&&node.clientWidth>0)paper.style.zoom=String(Math.min(1,(node.clientWidth-20)/(first.offsetWidth+12)))
      }
      observer=new ResizeObserver(resize);observer.observe(node);resize();status('ok')
    }
    const timer=window.setTimeout(()=>render().catch(()=>{if(!stale){node.replaceChildren();status('failed')}}),190)
    return ()=>{stale=true;clearTimeout(timer);observer?.disconnect()}
  },[draft,form])
  return <div className="paper-frame">
    <div className="paper-caption"><Eye size={16}/>Word 预览<span>分页以 Word 或 WPS 为准</span></div>
    {phase==='busy'&&<div className="paper-status"><LoaderCircle className="animate-spin" size={18}/>正在排版</div>}
    {phase==='failed'&&<div className="paper-status">预览暂不可用，请下载 Word 核对格式。</div>}
    <div className="paper-window" ref={host}/>
  </div>
}
function Editor({form,back}:{form:SchoolForm;back:()=>void}){
 const [draft,write]=useState(()=>drafts.get(form.id)??newDraft(form))
 const [row,select]=useState(0)
 const [style,setStyle]=useState<PolishStyle>('record')
 const [saving,wait]=useState(false),[showPreview,preview]=useState(false)
 const [paste,pasting]=useState(false),[lines,fill]=useState('')
 const [single,limit]=useState<number>()
 const [proposed,offer]=useState<SchoolDraft|null>(null),[before,undo]=useState<SchoolDraft|null>(null)
 const [tall,grow]=useState(false)
 const index=draft.rows
 const record=index[row]??[]
 const [expanded,expand]=useState(false)

 function update(d:SchoolDraft,reset=true){
   drafts.set(form.id,d);write(d);markDraft(form.id,hasContent(d))
   if(reset)undo(null)
 }
 function cell(k:number,value:string){
   const next=structuredClone(draft)
   next.rows[row][k]=value;update(next)
 }
 function insert(){
   const d=structuredClone(draft);d.rows.push(form.fields.map(()=>''));update(d);select(index.length)
 }
 function remove(){
   if(record.some(Boolean)&&!confirm('确认清除这条记录？'))return
   const d=structuredClone(draft)
   if(index.length===1)d.rows[row]=form.fields.map(()=>'')
   else {d.rows.splice(row,1);select(Math.max(0,row-1))}
   update(d)
 }
 function overwriteRows(){
   const incoming=lines.trimEnd().split(/\r?\n/).map(r=>r.split('\t'))
   if(!lines.trim())return
   if(incoming.length+row>form.capacity||incoming.some(r=>r.length>form.fields.length))return toast.error('行数或列数超出模板范围，请从所选行开始核对。')
   if(index.slice(row,row+incoming.length).some(r=>r.some(Boolean))&&!confirm('将覆盖所选起始行及后续对应行，确定继续？'))return
   const d=structuredClone(draft)
   incoming.forEach((r,i)=>{d.rows[row+i]=form.fields.map((_,k)=>r[k]?.trim()||'')})
   update(d);fill('');pasting(false);toast.success('已粘贴 '+incoming.length+' 行')
 }
 function suggestions(only?:number){
   const next=structuredClone(draft)
   let hasText=false,any=false
   next.rows.forEach((r,i)=>r.forEach((value,k)=>{
     if(k<form.proseStart||!value.trim())return
     if(only!==undefined&&(row!==i||only!==k))return
     hasText=true;const out=polish(r[k],style)
     if(out!==r[k])any=true
     r[k]=out
   }))
   if(!hasText)return toast('请先填写需要优化的正文或备注。')
   if(!any)return toast('暂未发现需要调整的常见表述，已保留原文。')
   limit(only);offer(next)
 }
 async function exportDoc(blank=false){
   wait(true)
   try {
     const content=blank?{...newDraft(form),year:draft.year,term:draft.term}:draft
     const blob=await schoolWord(form,content)
     const name=titleCode(form.id)+'.'+form.name
     saveDoc(blob,name+(blank?'_空表':'_'+localDate())+'.docx')
     if(!blank&&(!drafts.has(form.id)||drafts.get(form.id)===draft))markDraft(form.id,false)
   } catch(e){err(e)} finally{wait(false)}
 }
 const plain=()=>formText(form,draft)
 const nameOf=(i:number)=>'第 '+(i+1)+' 条'
 const rowCount=index.length
 return <div className={'forms editor'+(showPreview?' preview-on':'')+(tall?' wide-preview':'')}>
   <header className="docs-header">
     <div><button className="doc-back" onClick={back}><ChevronLeft size={16}/>行政文书</button>
       <h1><span>{titleCode(form.id)}</span>{form.name}</h1>
     </div>
     <div className="doc-actions">
       <button className="doc-btn view-toggle" onClick={()=>preview(!showPreview)}>{showPreview?<><PencilLine size={16}/>继续编辑</>:<><Eye size={16}/>Word 预览</>}</button>
       <button className="doc-btn" onClick={()=>void exportDoc(true)} disabled={saving}><FileDown size={16}/>下载空表</button>
       <button className="doc-btn primary" onClick={()=>void exportDoc()} disabled={saving}>{saving?<LoaderCircle className="animate-spin" size={16}/>:<Download size={16}/>}导出 Word</button>
     </div>
   </header>
   <div className="workdesk">
    <div className="entry-pane">
    <section className="doc-section">
      <div className="form-topline"><h2><PenLine size={17}/>填写文书</h2><button onClick={()=>{if(!hasContent(draft)||confirm('清空这份文书的全部草稿？')){drafts.delete(form.id);write(newDraft(form));select(0);undo(null);markDraft(form.id,false);pasting(false);fill('')}}}>清空草稿</button></div>
      <div className="school-term"><label>学年 <input className="doc-field" type="number" min="1900" max="2199" value={draft.year||''} onChange={e=>update({...draft,year:Number(e.target.value)})}/> 至 {draft.year?draft.year+1:'—'} 年</label>
       <select aria-label="学期" className="doc-field" value={draft.term} onChange={e=>update({...draft,term:e.target.value})}><option value="一">第一学期</option><option value="二">第二学期</option></select></div>
      <div className="doc-fields">
        <div><label htmlFor="doc-class">班级</label><input className="doc-field" id="doc-class" value={draft.classroom} placeholder="可留空" onChange={e=>update({...draft,classroom:e.target.value})}/></div>
        <div><label htmlFor="doc-teacher">班主任</label><input className="doc-field" id="doc-teacher" value={draft.teacher} placeholder="可留空" onChange={e=>update({...draft,teacher:e.target.value})}/></div>
      </div>

      {form.capacity>1&&<div className="records">
        <div className="record-nav">
          <button disabled={row===0} aria-label="上一条" onClick={()=>select(row-1)}><ChevronLeft size={16}/></button>
          <select value={row} onChange={e=>select(Number(e.target.value))} aria-label="选择记录">
            {Array.from({length:rowCount},(_,i)=><option value={i} key={i}>{nameOf(i)}{index[i]?.some(Boolean)?' · 已填':''}</option>)}
          </select>
          <button disabled={row+1>=rowCount} aria-label="下一条" onClick={()=>select(row+1)}><ChevronRight size={16}/></button>
          <button className="add-record" onClick={insert} disabled={index.length>=form.capacity}><Plus size={15}/>新增</button>
          <button onClick={()=>pasting(true)} aria-label="批量粘贴" title="从 Excel 粘贴多行"><ClipboardPaste size={16}/>粘贴</button>
          <button aria-label="删除本条" onClick={remove}><Trash2 size={15}/></button>
        </div>
        <small>已填 {index.filter(r=>r.some(Boolean)).length} / {form.capacity} 条 · 导出时每条记录另起一页，跳过空白条目</small>
      </div>}
      <div className="doc-fields">
        {form.fields.map((label,k)=>{
          const long=k>=form.proseStart

          const value=record[k]??''
          const longLabel=long||label.length>=10
          return <div key={row+'-'+k} className={longLabel?'full':''}><div className="field-title"><label htmlFor={'doc-field-'+k}>{label}</label>
          {long&&<button type="button" onClick={()=>suggestions(k)} title="按下方选择的风格，仅处理这段文字"><Sparkles size={12}/>优化此段</button>}</div>
          {long?<textarea className="doc-field" id={'doc-field-'+k} rows={4} placeholder={'请输入'+label+'，可粘贴日常记录后优化语句'} value={value} onChange={e=>cell(k,e.target.value)}/>
           :<input className="doc-field" id={'doc-field-'+k} placeholder={'填写'+label} value={value} onChange={e=>cell(k,e.target.value)}/>}
          </div>
        })}
      </div>
      <div className="polisher">
        <div className="form-topline"><h2><Sparkles size={17}/>自动优化语句</h2><span>本机处理</span></div>
        <p>只优化正文和备注，姓名、号码、成绩等独立栏位保持原样。可对照修改后再采用。</p>
        <div><select aria-label="优化风格" className="doc-field" value={style} onChange={e=>setStyle(e.target.value as PolishStyle)}>{Object.entries(styles).map(([v,s])=><option key={v} value={v}>{s}</option>)}</select>
        <button className="doc-btn primary" onClick={()=>suggestions()}><Sparkles size={15}/>自动优化语句</button>
        {before&&<button className="doc-btn" onClick={()=>{update(before);toast('已恢复优化前的文字')}}><Undo2 size={15}/>撤销优化</button>}</div>
      </div>
      <div className="small-controls">
        <button onClick={()=>navigator.clipboard.writeText(plain()).then(()=>toast.success('已复制文字')).catch(()=>toast.error('浏览器未允许复制'))}><Copy size={14}/>复制文字</button>
        <button onClick={()=>saveDoc(new Blob([plain()],{type:'text/plain;charset=utf-8'}),form.name+'.txt')}><FileDown size={14}/>下载文本</button>
        <button onClick={()=>expand(!expanded)}>{expanded?<ChevronUp size={14}/>:<ChevronDown size={14}/>}使用说明</button>
      </div>
      {expanded&&<p className="notes">可下载空白模板手写，也可在 Word 或 WPS 中继续编辑。优化语句使用本地规则，请核对人名、数字与事实。学校有统一格式时，请按校方要求调整后再提交。</p>}
      <p className="notes">草稿仅在本次打开期间保留，关闭前请导出。</p>
    </section></div>
    <div className="preview-pane">
      <button className="zoom-preview" onClick={()=>grow(!tall)}><ChevronsUpDown size={14}/>{tall?'并排编辑':'放大预览'}</button>
      <Paper form={form} draft={draft}/>
    </div>
   </div>
   <Dialog open={paste} onOpenChange={pasting}><DialogContent>
    <DialogTitle>从表格粘贴</DialogTitle><DialogDescription>从{nameOf(row)}开始，按下面的列序粘贴，不含表头或序号。每一行是一条记录。</DialogDescription>
    <p className="text-sm text-emerald-800">{form.fields.join('　/　')}</p>
    <textarea rows={8} value={lines} onChange={e=>fill(e.target.value)} className="doc-field" placeholder="选中 Excel 单元格，复制后在这里粘贴"/>
    <DialogFooter><Button variant="outline" onClick={()=>pasting(false)}>取消</Button><Button onClick={overwriteRows}>写入表格</Button></DialogFooter>
   </DialogContent></Dialog>
   <Dialog open={!!proposed} onOpenChange={o=>{if(!o)offer(null)}}><DialogContent className="sm:max-w-3xl">
    <DialogTitle>核对优化结果</DialogTitle><DialogDescription>{styles[style]} · {single===undefined?'全文':'当前段落'} · 建议可编辑，请核对姓名、时间、数字和处理结果。</DialogDescription>
    {proposed?.rows.flatMap((r,i)=>r.map((s,k)=>{
      if(single!==undefined&&(row!==i||single!==k))return null
      const original=draft.rows[i][k]
      if(k<form.proseStart||polish(original,style)===original)return null
      return <div key={i+'-'+k} className="review-diff"><strong>{form.fields[k]} · {nameOf(i)}</strong><div><section><span>原文</span><p>{original}</p></section><label>优化后<textarea aria-label="优化后" rows={4} value={s} onChange={e=>{const d=structuredClone(proposed);d.rows[i][k]=e.target.value;offer(d)}}/></label></div></div>
    }))}
    <DialogFooter><Button variant="outline" onClick={()=>offer(null)}>保留原文</Button><Button onClick={()=>{if(proposed){undo(draft);update(proposed,false);offer(null);toast.success('已采用，仍可撤销')}}}><Check/>采用优化</Button></DialogFooter>
   </DialogContent></Dialog>
 </div>
}
export default function Docs(){
 const [params,go]=useSearchParams()

 const [kw,search]=useState(''),[category,filter]=useState('全部'),[order,sort]=useState('hot')

 const active=forms.find(f=>f.id===Number(params.get('form')))
 if(active)return <Editor key={active.id} form={active} back={()=>go({})}/>
 const q=kw.trim()
 const list=forms.filter(f=>(category==='全部'||f.category===category)&&(!q||[titleCode(f.id),f.name,f.category,...f.fields].join(' ').includes(q)))
 const position=(id:number)=>popular.includes(id)?popular.indexOf(id):id+100
 if(order==='hot'&&category==='全部'&&!kw)list.sort((a,b)=>position(a.id)-position(b.id))
 return <div className="forms library">
  <header className="docs-header"><div><h1>行政文书</h1><p>{forms.length} 份班主任通用模板 · 支持本地编辑和 Word 导出</p></div>
    <div className="doc-actions"><label className="doc-search"><Search size={17}/><input placeholder="搜索编号、文书或字段" aria-label="搜索文书" value={kw} onChange={e=>search(e.target.value)}/></label>
    <select className="doc-field" value={order} onChange={e=>sort(e.target.value)} aria-label="排列方式"><option value="hot">常用优先</option><option value="num">编号顺序</option></select></div>
  </header>
  <div className="doc-notice"><span><School size={20}/></span><div><strong>通用 Word 文书</strong><p>选择模板后可编辑、优化语句和预览。若学校有指定表格，请按校方要求调整格式。</p></div></div>
  <nav>{themes.map(t=><button key={t} onClick={()=>filter(t)} aria-pressed={category===t}>{t}</button>)}</nav>
  {!list.length?<p>未找到匹配的文书，请换个关键词试试。</p>:null}
  <div className="formcards">{list.map(f=>{
    const draft=drafts.get(f.id)
    return <button key={f.id} data-form={f.id} onClick={()=>go({form:String(f.id)})}>
      <div className="doc-num"><FileCheck2 size={17}/> {titleCode(f.id)}</div>
      <div className="doc-name"><strong className="name-label">{f.name}</strong><p>{previewNames[f.id]||f.fields.slice(0,4).join('、')}</p></div>
      <div className="doc-meta"><span>{f.category}</span><small><Sparkles size={13}/>自动优化语句</small>{draft&&hasContent(draft)&&<small>有草稿</small>}<ArrowUpRight size={16}/></div>
    </button>
  })}</div>
 </div>
}
