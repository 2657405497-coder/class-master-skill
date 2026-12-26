import type {AppData} from './data'
export function careFor(data:AppData,today:string){
  const setting=data.care??{days:30,enabled:true,pauses:{}}
  const last=new Map<string,string>()
  for(const row of data.talks)if(row.date<=today&&row.date>(last.get(row.studentId)??''))last.set(row.studentId,row.date)
  const queue=data.students.filter(s=>s.status==='在读').map(person=>{
    const date=last.get(person.id)||''
    const gap=date?Math.floor((Date.parse(today)-Date.parse(date))/86400000):null
    const pause=setting.pauses[person.id]||''
    return {person,date,gap,pause}
  }).filter(r=>r.gap===null||r.gap>=setting.days)
  const waiting=queue.filter(r=>r.pause<=today)
  const roster=data.students.filter(s=>s.status==='在读')
  const week=Math.floor((Date.parse(today)-Date.parse('2024-01-01'))/604800000)
  const count=Math.max(roster.length,1)
  const start=((week*5)%count+count)%count
  const order=new Map([...roster.slice(start),...roster.slice(0,start)].map((s,i)=>[s.id,i]))
  const weekly=[...waiting].sort((a,b)=>order.get(a.person.id)!-order.get(b.person.id)!).slice(0,5)
  return {setting,waiting,weekly,later:queue.filter(r=>r.pause>today)}
}
export function outstanding(data:AppData){
 return data.dormChecks.filter(r=>r.issue?.trim()&&!r.checkedAt).sort((a,b)=>(a.dueDate||a.date).localeCompare(b.dueDate||b.date))
}
