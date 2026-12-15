import { EXAMS, type GradeRecord, type Student } from './data'

export function examOptions(grades:GradeRecord[],extra=''){
  return [...new Set([...EXAMS,...grades.map(g=>g.exam),extra].filter(Boolean))]
}
export function defaultExam(grades:GradeRecord[],requested?:string|null){
  if(requested&&examOptions(grades).includes(requested))return requested
  return grades.at(-1)?.exam||EXAMS[0]
}
export const heatRanges=[
  {text:'未录入',bg:'#F2F4F3',fg:'#85928f'},
  {text:'低于 60',bg:'#F9D4C9',fg:'#883a2c'},
  {text:'60 至 <75',bg:'#FBE8B6',fg:'#73511b'},
  {text:'75 至 <90',bg:'#CDE8E2',fg:'#225953'},
  {text:'90 及以上',bg:'#82C9AF',fg:'#113f35'},
]
export function heatStyle(score:number|null){
  const range=heatRanges[score===null?0:score<60?1:score<75?2:score<90?3:4]
  return {backgroundColor:range.bg,color:range.fg}
}
const round=(x:number)=>Math.round((x+Number.EPSILON)*100)/100
export function gradeView(students:Student[],grades:GradeRecord[],exam:string){
  const matrix=new Map(students.map(s=>[s.id,new Map<string,number>()]))
  const courses=new Set<string>()
  for(const g of grades){
    if(g.exam!==exam||!matrix.has(g.studentId)||!Number.isFinite(g.score))continue
    courses.add(g.subject)
    matrix.get(g.studentId)!.set(g.subject,g.score)
  }
  const subjects=[...courses]
  const rows=students.map(s=>{
    const scores=subjects.map(k=>matrix.get(s.id)!.get(k)??null)
    const valid=scores.filter((v):v is number=>v!==null)
    const sum=valid.reduce((a,b)=>a+b,0)
    const avg=valid.length?round(sum/valid.length):null
    const total=valid.length&&valid.length===subjects.length?Number(sum.toFixed(10)):null
    return {student:s,studentNo:s.studentNo||'',name:s.name,scores,avg,total,rank:null as number|null}
  })
  const complete=rows.filter(r=>r.total!==null).sort((a,b)=>b.total!-a.total!)
  complete.forEach((r,i)=>{r.rank=i>0&&complete[i-1].total===r.total?complete[i-1].rank:i+1})
  const stats=subjects.map((subject,i)=>{
    const scores=rows.map(r=>r.scores[i]).filter((v):v is number=>v!==null)
    return {subject,avg:round(scores.reduce((a,b)=>a+b,0)/scores.length),count:scores.length,pass:round(scores.filter(x=>x>=60).length/scores.length*100),
      high:Math.max(...scores),low:Math.min(...scores)}
  })
  const entered=stats.reduce((a,s)=>a+s.count,0)
  const recorded=rows.filter(r=>r.avg!==null).length
  return {subjects,rows,stats,complete:complete.length,entered,recorded,missing:rows.length*subjects.length-entered}
}
export type GradeView=ReturnType<typeof gradeView>
export type ScoreRow=GradeView['rows'][number]
export function downloadBlob(blob:Blob,name:string){
  const anchor=document.createElement('a')
  anchor.href=URL.createObjectURL(blob)
  anchor.download=name.replace(/[\\/:*?"<>|]/g,'-')+'.xlsx'
  anchor.click()
  setTimeout(()=>URL.revokeObjectURL(anchor.href),5000)
}

