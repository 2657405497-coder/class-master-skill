import { useEffect, useMemo, useRef, useState } from 'react'
import { Link,useSearchParams } from 'react-router'
import { ArrowUpRight, Check, ClipboardPaste, Download, FileSpreadsheet, FileDown, Plus, Upload, X, Undo2, LoaderCircle, FileUp } from 'lucide-react'
import { Dialog,DialogContent,DialogDescription,DialogTitle } from '@/components/ui/dialog'
import { toast } from 'sonner'
import { useStore,uid } from '@/lib/store'
import { SKILL_SUBJECT,SUBJECTS,type GradeRecord } from '@/lib/data'
import { defaultExam,gradeView,downloadBlob,type ScoreRow } from '@/lib/gradeView'
import { mergeGrades,planImport,detectLayout,type ImportPlan } from '@/lib/gradeImport'
import GradeHeat from './GradeHeat'
import GradeImporter,{ ExamChoice,type InputSheet } from './GradeImporter'
import './grades.css'

type Undo={before:GradeRecord[];after:GradeRecord[];exam:string;added:number;replaced:number}
type Book={fileName:string;source:InputSheet[]}
type Single={id:string;subject:string;value:string}
function ExcelArt(){
 return <svg aria-hidden className="gr-art" viewBox="0 0 270 185" fill="none">
  <ellipse cx="139" cy="162" rx="110" ry="10" fill="#b1d8c6" opacity=".46"/>
  <g transform="rotate(-11 145 90)"><rect x="56" y="18" width="166" height="126" rx="11" fill="#9bcab6"/><rect x="56" y="14" width="166" height="124" rx="11" fill="#c6e2d6"/><path d="M74 31H149" stroke="#8bbda9" strokeWidth="5" strokeLinecap="round"/></g>
  <g transform="rotate(6 145 90)"><rect x="53" y="32" width="173" height="127" rx="12" fill="#739e91"/>
   <rect x="53" y="27" width="173" height="127" rx="12" fill="white"/>
   <path d="M53 39Q53 27 65 27H214Q226 27 226 39V52H53Z" fill="#2c7360"/>
   {[68,78,88].map(x=><circle key={x} cx={x} cy="40" r="2.5" fill="#bbdac6"/>)}
   {Array.from({length:5},(_,i)=><g key={i} transform={'translate(69 '+(64+i*16)+')'}>
    <rect width="25" height="9" rx="3" fill="#dae6e2"/>{Array.from({length:5},(_,j)=><rect key={j} x={33+j*23} width="19" height="10" rx="2.5" fill={['#f7d7aa','#7fbda5','#b4dcd4','#f1b299','#92d1af','#cbe5d5','#7bc3ac'][(i*i+j*3+i)%7]}/>)}
   </g>)}
  </g>
  <g transform="rotate(-8 46 110)"><rect x="16" y="88" width="59" height="61" rx="14" fill="#1a5344"/><rect x="16" y="83" width="59" height="61" rx="14" fill="#238465"/>
   <path d="M35 100L56 127M55 100L35 127" stroke="white" strokeWidth="7" strokeLinecap="round"/></g>
  <circle cx="230" cy="53" r="21" fill="#e78451" stroke="#fff9ee" strokeWidth="4"/><path d="M222 53l5 5 11-11" stroke="white" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round"/>
  <path d="M25 33L28 40L35 43L28 46L25 53L22 46L15 43L22 40Z" fill="#dca451"/>
 </svg>
}

export default function Grades(){
 const {data,setData,state,period}=useStore()
 const [params,navigate]=useSearchParams()
 const initial=defaultExam(data.grades,params.get('exam'))
 const [batch,choose]=useState(initial)
 const exam=batch.trim()
 const [file,setBook]=useState<Book|null>(null),[busy,reading]=useState(false),[saving,save]=useState(false)
 const [drag,hover]=useState(false)
 const [undo,remember]=useState<Undo|null>(null)
 const [form,edit]=useState<Single|null>(null)
 const [paste,showPaste]=useState(false),[lines,fill]=useState(''),[course,setCourse]=useState(SUBJECTS[0])
 const [approval,approve]=useState<ImportPlan|null>(null)
 const fileInput=useRef<HTMLInputElement>(null),task=useRef<AbortController|null>(null)
 const model=useMemo(()=>gradeView(data.students,data.grades,exam),[exam,data.students,data.grades])
 const has=!!model.entered
 const subjects=[...new Set([...model.subjects,...SUBJECTS,SKILL_SUBJECT])]
 const pastePlan=useMemo(()=>{
   const text=lines.trim()
   if(!text)return null
   const ids=new Set(data.students.map(s=>s.studentNo?.toUpperCase()).filter(Boolean))
   const matrix=[['学号','姓名',course],...text.split(/\r?\n/).map(line=>{
     const tokens=line.trim().split(/[\t,，、\s]+/).filter(Boolean)
     if(!tokens.length)return []
     const score=tokens.length>1?tokens.pop()!:''
     const first=tokens[0]
     return tokens.length>1||ids.has(first?.toUpperCase())||/^\d+$/.test(first)?[first,tokens.slice(1).join(''),score]:['',first,score]
   })]
   return planImport(matrix,detectLayout(matrix,0),data.students,data.grades,exam)
 },[course,lines,data.students,data.grades,exam])
 const allow=!!pastePlan&&approval===pastePlan
 const replace=(value:boolean)=>approve(value?pastePlan:null)
 useEffect(()=>()=>task.current?.abort(),[])
 function selectExam(value:string){
   choose(value);replace(false)
   if(value&&value!==batch&&value.trim()===value&&(data.grades.some(g=>g.exam===value)||value===initial))navigate({exam:value},{replace:true,preventScrollReset:true})
 }
 function readSheet(input:File){
   if(!/\.(?:xlsx|xls)$/i.test(input.name))return toast.error('请使用 .xlsx 或 .xls 格式的成绩表。')
   if(input.size>20*1024*1024)return toast.error('文件超过 20 MB，请按班级拆分后再试。')
   task.current?.abort()
   const controller=new AbortController()
   task.current=controller
   reading(true)
   let worker:Worker
   try{worker=new Worker(new URL('../lib/readScores.worker.ts',import.meta.url),{type:'module'})}
   catch{reading(false);toast.error('未能启动表格读取，请刷新页面重试。');return}
   const timer=window.setTimeout(()=>fail('表格读取超时，请仅保留需要导入的工作表再试。'),30000)
   controller.signal.addEventListener('abort',()=>{worker.terminate();clearTimeout(timer)})
   function fail(reason:string){
     if(controller.signal.aborted)return
     toast.error(reason);controller.abort();reading(false)
   }
   worker.onerror=e=>{e.preventDefault();fail('工作簿读取失败，请检查文件或另存为 .xlsx 格式。')}
   worker.onmessage=({data:result}:{data:{sheets:InputSheet[];error?:string}})=>{
     if(controller.signal.aborted)return
     if(result.error)return fail(result.error)
     controller.abort();reading(false)
     setBook({fileName:input.name,source:result.sheets})
   }
   input.arrayBuffer().then(buf=>{if(!controller.signal.aborted)worker.postMessage(buf,[buf])}).catch(()=>fail('无法读取所选文件，请确认文件可用。'))
 }
 function apply(plan:ImportPlan,target:string,overwrite:boolean){
   if(state!=='ready'||plan.error)return
   const next=mergeGrades(data.grades,target,plan,overwrite,uid)
   if(next===data.grades){toast('没有可写入的新分数，请核对预览。');return}
   const added=plan.changes.filter(c=>c.old===null).length
   setData(prev=>{
     if(prev!==data){toast.error('名册或成绩已更新，请重新核对预览。');return prev}
     remember({before:prev.grades,after:next,exam:target,added,replaced:overwrite?plan.changes.length-added:0})
     choose(target);navigate({exam:target},{replace:true,preventScrollReset:true})
     setBook(null);showPaste(false);fill('');replace(false)
     return {...prev,grades:next}
   })
 }
 function reverse(){
   if(!undo||state!=='ready')return
   setData(prev=>{
     if(prev.grades!==undo.after){toast.error('成绩已有其他改动，请核对当前记录。');return prev}
     remember(null)
     return {...prev,grades:undo.before}
   })
 }
 async function exportBook(template=false){
   if(!exam)return toast.error('请先填写考试名称。')
   save(true)
   try{
    const {gradeWorkbook}=await import('@/lib/gradeExport')
    const names=template?(exam.includes('技能')?[SKILL_SUBJECT]:[...new Set([...SUBJECTS,...model.subjects])]):model.subjects
    const className=data.classInfo.className||'我的班级'
    const result=await gradeWorkbook({className,exam,subjects:names,rows:model.rows.map(r=>({name:r.name,studentNo:r.studentNo,scores:r.scores}))},template)
    downloadBlob(result,className+'_'+period.term+'_'+exam+(template?'_成绩录入模板':'_成绩与热力图'))
   }catch(e){toast.error(e instanceof Error?e.message:'Excel 导出失败，请重试。')}finally{save(false)}
 }
 function changeScore(){
   if(!form||!exam)return
   const {id,subject,value}=form
   if(!id||!subject.trim())return toast.error('请选择学生并填写科目。')
   if(!value.trim()||!Number.isFinite(Number(value))||Number(value)<0||Number(value)>100)return toast.error('请输入 0 至 100 的分数。')
   const target=subject.trim()
   setData(prev=>{
     const matching=(g:GradeRecord)=>g.studentId===id&&g.exam===exam&&g.subject===target
     const existed=prev.grades.filter(matching).at(-1)
     const item={id:existed?.id||uid(),exam,studentId:id,subject:target,score:Number(value)}
     return {...prev,grades:existed?prev.grades.filter(g=>!matching(g)||g===existed).map(g=>g===existed?item:g):[...prev.grades,item]}
   })
   edit(null)
 }
 function openCell(row:ScoreRow,subject:string,score:number|null){edit({id:row.student.id,subject,value:score===null?'':String(score)})}
 const originals=form?data.grades.filter(g=>g.exam===exam&&g.studentId===form.id&&g.subject===form.subject.trim()):[]
 const existing=originals.at(-1)
 const pick=()=>fileInput.current?.click()
 const undoShown=undo&&undo.after===data.grades&&exam===undo.exam
 return <div className={'grade-page'+(drag?' gr-drag':'')} onDragOver={e=>{e.preventDefault();hover(true)}} onDragLeave={e=>{if(!e.currentTarget.contains(e.relatedTarget as Node))hover(false)}}
    onDrop={e=>{
     e.preventDefault();hover(false)
     if(file||busy)return
     if(e.dataTransfer.files.length!==1)return toast('请一次拖入一个 Excel 文件。')
     readSheet(e.dataTransfer.files[0])
    }}>
  <input type="file" hidden ref={fileInput} accept=".xlsx,.xls" aria-label="选择 Excel 成绩文件" onChange={e=>{
   const f=e.target.files?.[0];if(f)readSheet(f);e.target.value=''
  }}/>
  <div className="gr-title">
   <div><h1>成绩管理</h1><p>全班 {data.students.length} 人 · 百分制</p></div>
   <div className="gr-actions">
    <ExamChoice value={batch} change={selectExam} extra={initial}/>
    <button className="g-button white" disabled={saving||!has} onClick={()=>void exportBook()} title="导出本次考试全班成绩、各科统计和热力图"><Download size={16}/>导出 Excel</button>
    <button className="g-button accent" onClick={pick} disabled={busy}><Upload size={16}/>导入 Excel</button>
   </div>
  </div>
  {!data.students.length&&<section className="grade-panel p-4">班级还没有学生。<Link className="g-link" to="/students?import=registry">先导入学生学籍 →</Link></section>}
  {!has&&<section className="gr-welcome">
    <div><h2>一张成绩表，导入全班各科</h2>
     <p>直接把 Excel 拖到这里，或点击选择文件。导入前可核对学生、科目和异常分数。</p>
     <div><button className="g-button green" onClick={pick} disabled={busy}><FileUp size={17}/>选择成绩表</button>
      <button className="g-link" disabled={saving} onClick={()=>void exportBook(true)}><FileDown size={16}/>下载带名册的模板</button></div>
     <small>支持 .xlsx、.xls，最大 20 MB。文件在本机处理。</small>
    </div><ExcelArt/>
  </section>}
  <div className="gr-subbar"><div>
    <button className="g-link" onClick={()=>{showPaste(!paste);replace(false)}}><ClipboardPaste size={15}/>批量粘贴导入</button>
    <button className="g-link" disabled={!exam} onClick={()=>edit({id:'',subject:subjects[0],value:''})}><Plus size={16}/>录入成绩</button>
    {has&&<button className="g-link" disabled={saving} onClick={()=>void exportBook(true)}><FileDown size={15}/>下载模板</button>}
   </div>{has&&<Link className="g-link" to={'/analytics?exam='+encodeURIComponent(exam)}>查看学情分析<ArrowUpRight size={15}/></Link>}
  </div>
  {paste&&<section className="grade-panel gr-paste">
   <div><h2>粘贴单科成绩</h2><select aria-label="粘贴科目" value={course} onChange={e=>{setCourse(e.target.value);replace(false)}}>{subjects.map(s=><option key={s}>{s}</option>)}</select>
    <button className="g-link" aria-label="关闭粘贴" onClick={()=>showPaste(false)}><X size={17}/></button></div>
   <textarea placeholder={'每行粘贴“学号 分数”或“姓名 分数”，不含表头\nS001 85\nS002 92'} rows={4} value={lines} onChange={e=>{fill(e.target.value);replace(false)}}/>
   {pastePlan&&<p>{pastePlan.error||('可新增 '+pastePlan.changes.filter(c=>c.old===null).length+' 条，跳过空白或缺考 '+(pastePlan.blanks+pastePlan.absent)+' 条，分数相同 '+pastePlan.unchanged+' 条。')}
   {pastePlan.issues.slice(0,4).map((i,k)=><span key={k}> 第 {i.row} 行{ i.message }。</span>)}</p>}
   <div>{pastePlan?.changes.some(c=>c.old!==null)&&<label><input type="checkbox" checked={allow} onChange={e=>replace(e.target.checked)}/> 覆盖 {pastePlan.changes.filter(c=>c.old!==null).length} 条已有成绩</label>}
    <button className="g-button green" disabled={state!=='ready'||!pastePlan?.changes.some(c=>c.old===null||allow)} onClick={()=>pastePlan&&apply(pastePlan,exam,allow)}>导入</button></div>
  </section>}
  {undoShown&&<div className="gr-result" role="status"><Check size={17}/><span>新增 {undo.added} 条，更新 {undo.replaced} 条 · {state==='ready'?'已保存，热力图已同步':state==='writing'?'正在保存':'尚未保存，请核对页面提示'}</span>
    <button className="g-link" disabled={state!=='ready'} onClick={reverse}><Undo2 size={15}/>撤销本次导入</button></div>}
  {has?<><section className="gr-stats grade-panel">
    <div><small>已有成绩</small><strong>{model.recorded}<em> / {data.students.length} 人</em></strong></div>
    <div><small>已录科目</small><strong>{model.subjects.length}<em> 科</em></strong></div>
    <div><small>已录科目齐全</small><strong>{model.complete}<em> 人</em></strong></div>
    <div><small>缺分项</small><strong>{model.missing}<em> 项</em></strong></div>
   </section>
   <GradeHeat key={exam} model={model} edit={openCell}/>
   <section className="grade-panel gr-subject"><h2>各科平均分与及格率</h2>
    <div>{model.stats.map(s=><article key={s.subject}><strong>{s.subject}</strong><small>实录 {s.count} 人 · 最高 {s.high} · 最低 {s.low}</small>
     <div>均分<i><b style={{width:s.avg+'%'}}/></i><em>{s.avg}</em></div>
     <div>及格<i><b style={{width:s.pass+'%'}}/></i><em>{s.pass}%</em></div></article>)}</div>
   </section>
  </>:<section className="grade-panel gr-help"><div><FileSpreadsheet size={20}/><h2>成绩表怎么排</h2></div>
    <p>学号和姓名至少保留一列。同名学生请填写学号。可以直接使用学校原表，科目名称支持修改。</p>
    <div className="gr-scroll"><table><thead><tr>{['学号','姓名','语文','数学','英语','专业课'].map(s=><th key={s}>{s}</th>)}</tr></thead>
    <tbody>{[['S001','示例甲','92.5','86','76','98'],['S002','示例乙','68','0','缺考','85']].map(r=><tr key={r[0]}>{r.map((v,i)=><td key={i}>{v}</td>)}</tr>)}</tbody></table></div>
    <footer>示例数据 · 每人一行或每科一行都能识别。导入后自动生成热力图，导出的 Excel 含成绩、统计和热力图。</footer>
  </section>}
  {busy&&<div className="gr-loading" role="status"><LoaderCircle className="animate-spin" size={17}/>正在本机读取成绩表…<button className="g-link" onClick={()=>{task.current?.abort();reading(false)}}>取消</button></div>}
  {file&&<GradeImporter {...file} exam={exam} cancel={()=>setBook(null)} commit={apply}/>}
  <Dialog open={!!form} onOpenChange={open=>{if(!open)edit(null)}}>
   <DialogContent className="gr-single"><DialogTitle>录入成绩</DialogTitle><DialogDescription>{exam}</DialogDescription>
   {form&&<form onSubmit={e=>{e.preventDefault();changeScore()}}>
     <label>学生<select required value={form.id} onChange={e=>edit({...form,id:e.target.value})}><option value="">请选择学生</option>{data.students.map(s=><option key={s.id} value={s.id}>{s.name} {s.studentNo}</option>)}</select></label>
     <label>科目 / 工种<input list="gr-subjects" maxLength={60} required value={form.subject} onChange={e=>edit({...form,subject:e.target.value})}/></label>
     <datalist id="gr-subjects">{subjects.map(s=><option key={s} value={s}/>)}</datalist>
     <label>分数<input required type="number" min={0} max={100} step="any" value={form.value} onChange={e=>edit({...form,value:e.target.value})}/></label>
     {originals.length>1?<p>该科有 {originals.length} 条记录（{originals.map(g=>g.score).join('、')}）。保存后合并为本次填写的一条。</p>:existing&&<p>原成绩 {existing.score} 分，保存后将替换。</p>}
     <div><button type="button" className="g-button white" onClick={()=>edit(null)}>取消</button>
     <button className="g-button accent" disabled={state!=='ready'}>保存</button></div>
   </form>}</DialogContent>
  </Dialog>
 </div>
}
