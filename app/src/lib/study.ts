import type {AppData,GradeRecord} from './data'

export function reviewScope(source:AppData,exam:string,from:string,to:string){
  const within=(row:{date:string})=>(!from||row.date>=from)&&(!to||row.date<=to)
  return {...source,
    attendance:source.attendance.filter(within),conduct:source.conduct.filter(within),
    talks:source.talks.filter(within),contacts:source.contacts.filter(within),
    leaves:source.leaves.filter(l=>(!from||l.end>=from)&&(!to||l.start<=to)),
    grades:exam?source.grades.filter(g=>g.exam===exam):[]}
}
export function studyEvidence(grades:GradeRecord[],studentId:string){
  const groups=new Map<string,GradeRecord[]>()
  for(const grade of grades){
    if(grade.studentId!==studentId)continue
    const records=groups.get(grade.exam)??[]
    records.push(grade)
    groups.set(grade.exam,records)
  }
  return [...groups.entries()].map(([exam,records])=>{
    const skills=records.filter(g=>/技能|实操|实训|鉴定/.test(g.exam+g.subject))
    const avg=(records.reduce((total,r)=>total+r.score,0)/records.length).toFixed(1)
    return exam+' · 已录 '+records.length+' 科，均分 '+avg+(skills.length?'，技能项目 '+skills.map(r=>r.subject+' '+r.score).join('、'):'')
  })
}
