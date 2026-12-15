import { useState } from 'react'
import { ArrowDown, ArrowUp, ArrowUpDown, Search, Table2, Grid3X3 } from 'lucide-react'
import { heatRanges, heatStyle, type GradeView, type ScoreRow } from '@/lib/gradeView'
import './grades.css'

type Props = { model:GradeView; edit?:(row:ScoreRow,subject:string,score:number|null)=>void }
export default function GradeHeat({model,edit}:Props){
 const [query,search]=useState(''), [paint,show]=useState(true),[filter,restrict]=useState('all')
 const [sort,order]=useState({by:'',desc:false})
 const {subjects,rows,stats}=model
 const key=query.trim().toLowerCase()
 const visible=rows.filter(r=>(!key||r.name.toLowerCase().includes(key)||r.studentNo.toLowerCase().includes(key))&&
   (filter==='all'||(filter==='incomplete'?r.scores.includes(null):r.scores.some(n=>n!==null&&n<60))))
 const idx=subjects.indexOf(sort.by.slice(1))
 function value(r:ScoreRow){
   return sort.by==='avg'?r.avg:sort.by==='total'||sort.by==='rank'?r.total:r.scores[idx]
 }
 if(sort.by)visible.sort((a,b)=>{
   if(sort.by==='student')return (sort.desc?-1:1)*a.studentNo.localeCompare(b.studentNo,'zh',{numeric:true})
   const x=value(a),y=value(b)
   return x==null?y==null?0:1:y==null?-1:sort.desc?y-x:x-y
 })
 function col(by:string,label:string,sub?:string){
   const active=sort.by===by
   const Icon=active?(sort.desc?ArrowDown:ArrowUp):ArrowUpDown
   return <th key={by} scope="col" className={by==='student'?'gh-first':''} aria-sort={active?(sort.desc?'descending':'ascending'):'none'}>
    <button type="button" onClick={()=>order({by,desc:active?!sort.desc:by!=='student'})} title={'按'+label+'排序'}>
      {label}<Icon size={12} aria-hidden/>
    </button>{sub&&<small>{sub}</small>}</th>
 }
 return <section className="grade-panel g-heat">
  <div className="gh-head">
   <div><h2>{paint?'全班成绩热力图':'成绩明细'}<small>{visible.length} / {rows.length} 人</small></h2></div>
   <div className="gh-tools">
    <label><Search size={15}/><input type="search" aria-label="搜索学生成绩" placeholder="姓名或学号" value={query} onChange={e=>search(e.target.value)}/></label>
    <select aria-label="成绩筛选" value={filter} onChange={e=>restrict(e.target.value)}><option value="all">全部学生</option><option value="incomplete">有缺分</option><option value="fail">有未及格科目</option></select>
    <div className="gh-switch"><button aria-label="热力图" title="热力图" aria-pressed={paint} onClick={()=>show(true)}><Grid3X3 size={16}/></button>
    <button aria-label="明细表" title="明细表" aria-pressed={!paint} onClick={()=>show(false)}><Table2 size={16}/></button></div>
   </div>
  </div>
  <div className="gh-key">{paint&&heatRanges.map(h=><span key={h.text}><i style={{background:h.bg}}/>{h.text}</span>)}{edit&&<small>点分数可修改，点表头可排序</small>}</div>
  <div className="gh-scroll" tabIndex={0} role="region" aria-label="成绩明细表">
   <table className={paint?'gh-painted':''}><thead><tr>{col('student','学生','学号')}
    {subjects.map((s,i)=>col('s'+s,s,'均分 '+stats[i].avg))}
    {col('total','总分')}{col('avg','平均分')}<th scope="col">名次</th>
   </tr></thead>
   <tbody>{visible.map(r=><tr key={r.student.id}>
    <th scope="row" className="gh-first">{r.name}<small>{r.studentNo}</small></th>
    {r.scores.map((v,i)=>{
      const desc=r.name+' · '+subjects[i]+' · '+(v===null?'未录入':v+' 分')
      return <td key={subjects[i]}>{edit?<button className="gh-cell" aria-label={desc} title={desc+'，点击修改'} style={paint?heatStyle(v):{}} onClick={()=>edit(r,subjects[i],v)}>{v??'—'}</button>
       :<span className="gh-cell" title={desc} style={paint?heatStyle(v):{}}>{v??'—'}</span>}</td>
    })}
    <td>{r.total??'—'}</td><td><b>{r.avg??'—'}</b></td><td>{r.rank??'—'}</td>
   </tr>)}</tbody></table>
   {!visible.length&&<p className="gh-none">没有符合条件的学生</p>}
  </div>
  <footer>均分只计个人已有成绩。班内已有成绩的科目全部录齐，才计算总分和名次。总分相同者并列。</footer>
 </section>
}
