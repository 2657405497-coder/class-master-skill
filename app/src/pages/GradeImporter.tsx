import { useMemo, useState } from 'react'
import { AlertCircle, ChevronDown, FileSpreadsheet, Settings2, X, Check, ChevronLeft, ChevronRight } from 'lucide-react'
import { Dialog,DialogContent,DialogDescription,DialogTitle } from '@/components/ui/dialog'
import { useStore } from '@/lib/store'
import { detectLayout, planWorkbook, type Layout, type ImportPlan } from '@/lib/gradeImport'
import { examOptions } from '@/lib/gradeView'
import type { Student } from '@/lib/data'

export type InputSheet={name:string;rows:string[][];formulas?:boolean}
type Sheet=InputSheet&{layout:Layout}
const isLong=(l:Layout)=>l.longSubject>=0||l.longScore>=0
function letter(col:number){
  let v=''
  for(let i=col+1;i>0;i=Math.floor((i-1)/26))v=String.fromCharCode(65+(i-1)%26)+v
  return v
}
const short=(s:string,n=25)=>s.length>n?s.slice(0,n)+'…':s
function bySheet(source:InputSheet[]){
  const sheets=source.map(s=>{
    const layout=detectLayout(s.rows)
    // A single generic “成绩” column often takes its subject from the worksheet tab.
    if(!isLong(layout)&&!layout.subjects.some(c=>c.enabled)){
      const candidates=layout.subjects.filter(c=>/^(成绩|考试成绩|得分|分数|成绩分数|score)$/i.test(c.subject))
      if(candidates.length===1&&/^(语文|数学|英语|政治|历史|物理|化学|生物|地理|体育|思想政治|旅游学概论|计算机基础|人工智能通识)(?:成绩|分数)?$/.test(s.name)){
        candidates[0].enabled=true
        candidates[0].subject=s.name.replace(/(成绩|分数)$/,'')
      }
    }
    return {...s,layout}
  })
  const first=sheets.findIndex(({layout:l})=>(l.no>=0||l.name>=0)&&(isLong(l)||l.subjects.some(c=>c.enabled)))
  const fallback=sheets.findIndex(({layout:l})=>l.no>=0||l.name>=0)
  const index=first<0?Math.max(0,fallback):first
  return {sheets,index,selected:[index]}
}
export function ExamChoice({value,change,extra='',label='考试批次'}:{value:string;change:(v:string)=>void;extra?:string;label?:string}){
  const {data}=useStore()
  const [custom,typing]=useState(false)
  const choices=examOptions(data.grades,extra)
  if(custom)return <span className="gr-custom"><input aria-label="新考试名称" autoFocus value={value} maxLength={60} onChange={e=>change(e.target.value)} placeholder="输入考试名称"/>
    <button aria-label="返回考试列表" type="button" onClick={()=>{typing(false);change(extra||choices[0])}}><X size={15}/></button></span>
  return <select aria-label={label} value={value} onChange={e=>{const s=e.target.value;if(!s)typing(true);change(s)}}>
   {[...new Set([...choices,value].filter(Boolean))].map(x=><option key={x}>{x}</option>)}<option value="">＋ 新建考试</option>
  </select>
}
function Mapping({sheet,onChange}:{sheet:Sheet;onChange:(l:Layout)=>void}){
 const {rows,layout:l}=sheet
 const width=rows.reduce((w,r)=>Math.max(w,r.length),0)
 const choices=Array.from({length:width},(_,i)=>i)
 const head=rows[l.header]||[], example=rows[l.header+1]||[]
 function choose(field:'name'|'no'|'longScore'|'longSubject',col:number){
   const next={...l,[field]:col}
   const list=choices.filter(c=>c!==next.no&&c!==next.name)
   next.subjects=list.map(c=>l.subjects.find(t=>t.col===c)||{col:c,subject:head[c]||'',enabled:false})
   onChange(next)
 }
 const selector=(label:string,key:'name'|'no'|'longScore'|'longSubject')=><label>{label}
  <select aria-label={label} value={l[key]} onChange={e=>choose(key,Number(e.target.value))}>
   <option value={-1}>未指定</option>{choices.map(c=><option key={c} value={c}>{letter(c)} · {short(head[c]||example[c]||'空列',15)}</option>)}
  </select></label>
 const long=isLong(l)
 const [forceLong,showLong]=useState(long)
 function update(col:number,v:{subject?:string;enabled?:boolean}){
   onChange({...l,subjects:l.subjects.map(c=>c.col===col?{...c,...v}:c)})
 }
 return <div className="gi-map">
   <div className="gi-mapline">
    <label>表头行<select aria-label="表头行" value={l.header} onChange={e=>{
       const next=detectLayout(rows,Number(e.target.value));showLong(isLong(next));onChange(next)
    }}>
      <option value={-1}>没有表头</option>
      {rows.map((r,i)=>r.length?<option key={i} value={i}>第 {i+1} 行 · {short(r.filter(Boolean).slice(0,4).join(' / '),26)}</option>:null)}
    </select></label>
    {selector('学号列','no')}{selector('姓名列','name')}
    <label>表格形式<select aria-label="表格形式" value={long||forceLong?'long':'wide'} onChange={e=>{
       const enabled=e.target.value==='long'
       showLong(enabled)
       if(!enabled)onChange({...l,longSubject:-1,longScore:-1})
       else onChange({...l,longSubject:l.subjects[0]?.col??-1,longScore:l.subjects[1]?.col??-1})
    }}><option value="wide">每科一列</option><option value="long">每科一行</option></select></label>
    {(long||forceLong)&&<>{selector('科目列','longSubject')}{selector('分数列','longScore')}</>}
   </div>
   {!long&&!forceLong&&<><p>勾选要导入的科目列，列名可修改。总分、名次等由平台计算。</p>
    <div className="gi-cols">{l.subjects.map(c=><label key={c.col}>
     <input type="checkbox" aria-label={'导入 '+letter(c.col)+' 列'} checked={c.enabled} onChange={e=>update(c.col,{enabled:e.target.checked})}/>
     <b>{letter(c.col)}</b><input type="text" aria-label={letter(c.col)+' 列科目名称'} value={c.subject} placeholder="输入科目名" maxLength={60} onChange={e=>update(c.col,{subject:e.target.value,enabled:true})}/>
    </label>)}</div></>}
   <div className="gi-sample"><table><tbody>{rows.slice(Math.max(l.header,0),l.header+4).map((r,i)=><tr key={i}><th>{Math.max(l.header,0)+1+i}</th>
     {choices.map(col=><td key={col}>{short(r[col]||'—',25)}</td>)}</tr>)}</tbody></table></div>
 </div>
}

function Review({plan,sheets,students,overwrite}:{plan:ImportPlan;sheets:Sheet[];students:Student[];overwrite:boolean}){
 const [tab,choose]=useState('changes'),[page,go]=useState(0)
 const map=new Map(students.map(s=>[s.id,s]))
 const all=new Map(sheets.map(s=>[s.name,s]))
 const changed=plan.changes.filter(c=>c.old!==null)
 const add=plan.changes.filter(c=>c.old===null)
 const tabs=[['changes','新增',add.length],['replace','已有分数变动',changed.length],['issues','异常',plan.issues.length]] as const
 const active=tabs.find(t=>t[0]===tab&&t[2])||tabs.find(t=>t[2])
 if(!active)return <div className="gi-clear">{plan.unchanged?'现有成绩和表格一致，无需重复导入。':'没有可以导入的成绩，请核对所选工作表和列。'}</div>
 const issues=active[0]==='issues'
 const entries=active[0]==='changes'?add:changed
 const maxPage=Math.ceil(active[2]/50)-1
 const start=Math.min(page,maxPage)*50
 const locate=(v:{sheet?:string;row:number;col:number})=>(sheets.length>1?v.sheet+' · ':'')+letter(v.col)+(v.row+1)
 return <div>
   <div className="gi-tabs">{tabs.map(([k,title,count])=><button aria-pressed={active[0]===k} disabled={!count} key={k} className={k==='issues'&&count?'gi-alert':''} onClick={()=>{choose(k);go(0)}}>{title} {count}</button>)}</div>
   <div className="gi-preview" key={active[0]+start}>
     <table><thead><tr><th>单元格</th>{issues?<><th>原内容</th><th>提示</th></>:<><th>姓名</th><th>学号</th><th>科目</th><th>成绩</th><th>处理</th></>}</tr></thead>
     <tbody>{issues?plan.issues.slice(start,start+50).map((x,i)=><tr key={i}><td>{locate(x)}</td><td>{short(all.get(x.sheet||'')?.rows[x.row]?.[x.col]||'—',22)}</td><td>{x.message}</td></tr>)
       :entries.slice(start,start+50).map((x,i)=><tr key={i}><td>{locate(x)}</td><td>{map.get(x.studentId)?.name}</td><td>{map.get(x.studentId)?.studentNo}</td><td>{x.subject}</td>
       <td>{x.old!==null&&<span>{x.old} → </span>}<b>{x.score}</b></td><td>{x.old===null?'新增':overwrite?'覆盖':'保留原分'}</td></tr>)}</tbody>
     </table>
   </div>
   {maxPage>0&&<div className="gi-pager"><button aria-label="上一页" disabled={start===0} onClick={()=>go(start/50-1)}><ChevronLeft size={15}/></button>
    {start/50+1} / {maxPage+1}<button aria-label="下一页" disabled={start/50>=maxPage} onClick={()=>go(start/50+1)}><ChevronRight size={15}/></button></div>}
 </div>
}

type Props={fileName:string;source:InputSheet[];exam:string;cancel:()=>void;commit:(plan:ImportPlan,exam:string,overwrite:boolean)=>void}
export default function GradeImporter({fileName,source,exam,cancel,commit}:Props){
 const {data,state,period}=useStore()
 const [book,write]=useState(()=>bySheet(source))
 const {sheets,index,selected}=book
 const [batch,setBatch]=useState(exam)
 const [approval,approve]=useState<ImportPlan|null>(null)
 const current=sheets[index],l=current.layout
 const active=useMemo(()=>selected.map(i=>sheets[i]),[selected,sheets])
 const plan=useMemo(()=>planWorkbook(active,data.students,data.grades,batch.trim()),[active,data.students,data.grades,batch])
 const overwrite=approval===plan
 const replace=(ok:boolean)=>approve(ok?plan:null)
 const normalize=(s:string)=>s.normalize('NFKC').toUpperCase().replace(/\s+/g,'')
 const filled=new Set([...data.grades.filter(g=>g.exam===batch.trim()),...plan.changes].map(g=>normalize(g.subject)))
 const emptySubjects=[...new Set(active.flatMap(s=>isLong(s.layout)?[]:s.layout.subjects.filter(c=>c.enabled&&!filled.has(normalize(c.subject))).map(c=>c.subject)))]
 const count=plan.changes.filter(c=>c.old===null||overwrite).length
 const existing=plan.changes.filter(c=>c.old!==null).length
 const [manual,configure]=useState(!!plan.error)
 const long=isLong(l)
 const mapped=l.subjects.filter(c=>c.enabled)
 function select(i:number,chosen:number[]){
   write({...book,index:i,selected:chosen})
   replace(false)
   configure(false)
 }
 const change=(layout:Layout)=>{
    write({...book,sheets:sheets.map((s,i)=>i===index?{...s,layout}:s)})
    replace(false)
 }
 const label=(c:number,s:string)=>c<0?'':letter(c)+' 列'+s
 return <Dialog open onOpenChange={o=>{if(!o)cancel()}}><DialogContent className="gi-dialog" onPointerDownOutside={e=>e.preventDefault()}>
    <div className="gi-heading"><span><FileSpreadsheet size={23}/></span><div><DialogTitle>核对导入成绩</DialogTitle><DialogDescription>{data.classInfo.className} · {period.term} · {short(fileName,52)} · 仅在本机读取</DialogDescription></div></div>
    <div className="gi-body">
      <div className="gi-toolbar">
        <label>导入到<ExamChoice extra={exam} label="导入到" value={batch} change={v=>{setBatch(v);replace(false)}}/></label>
        <label>工作表<select value={index} aria-label="工作表" onChange={e=>{
           const i=Number(e.target.value)
           select(i,selected.length>1?[...new Set([...selected,i])]:[i])
        }}>{sheets.map((s,i)=><option key={s.name} value={i}>{s.name}</option>)}</select></label>
        <button onClick={()=>configure(!manual)} className="g-button white"><Settings2 size={15}/>调整列<ChevronDown size={13}/></button>
      </div>
      {sheets.length>1&&<details className="gi-more"><summary>合并多张工作表 · 已选 {selected.length} 张</summary>
        <p>仅勾选同一次考试的成绩。点击已选表名可单独调整列。</p>
        <div>{sheets.map((s,i)=><span key={i} data-active={i===index}>
          <input aria-label={'合并 '+s.name} type="checkbox" checked={selected.includes(i)} disabled={i===index&&selected.length===1} onChange={e=>{
             const next=e.target.checked?[...selected,i]:selected.filter(n=>n!==i)
             select(e.target.checked?i:next.includes(index)?index:next[0],next)
          }}/><button onClick={()=>select(i,selected.includes(i)?selected:[...selected,i])}>{s.name}</button></span>)}</div>
      </details>}
      {active.some(s=>s.formulas)&&<p className="gi-format">公式只读取文件中已保存的结果。如公式有变动，请先在 Excel 中重新计算并保存。</p>}
      <div className="gi-recognized">{l.header>=0?'第 '+(l.header+1)+' 行表头':'无表头'} · {[label(l.no,'学号'),label(l.name,'姓名')].filter(Boolean).join('、')}
       {long?' · 按科目和分数逐行读取':' · 已选 '+mapped.length+' 科'}{!long&&mapped.map(c=><span key={c.col}>{short(c.subject,22)}</span>)}</div>
      {(manual||plan.error)&&<Mapping key={index} sheet={current} onChange={change}/>}
      {plan.error?<p role="alert" className="gi-warning"><AlertCircle size={17}/>{plan.error}</p>:<>
       <div className="gi-stats"><span>匹配 <b>{plan.matched}</b> 人</span><span>新增 <b>{plan.changes.length-existing}</b></span>
        <span>分数相同 <b>{plan.unchanged}</b></span><span>缺考 <b>{plan.absent}</b></span><span>空白 <b>{plan.blanks}</b></span></div>
       {!!emptySubjects.length&&<p className="gi-format">{short(emptySubjects.join('、'),80)} 没有有效分数，暂不纳入本次统计。</p>}
       {!!existing&&<label className="gi-warning"><input type="checkbox" checked={overwrite} onChange={e=>replace(e.target.checked)}/>用新分数覆盖 {existing} 条已有成绩，未勾选时保留原分</label>}
       <Review plan={plan} sheets={active} students={data.students} overwrite={overwrite}/>
      </>}
    </div>
    <div className="gi-bottom">
      <small>{plan.issues.length?'异常项将跳过。':''}只写入百分制成绩，空白和缺考保留原记录。</small>
      <div><button className="g-button white" onClick={cancel}>取消</button>
      <button className="g-button accent" disabled={!!plan.error||!count||state!=='ready'} onClick={()=>commit(plan,batch.trim(),overwrite)}><Check size={16}/>确认导入 {count} 条</button></div>
    </div>
 </DialogContent></Dialog>
}
