import type {AppData,TalkRecord,ContactRecord} from './data'
import {stamp} from './leave.ts'
export function reportLines(data:AppData,from:string,to:string){
 const lines=data.talks.filter(t=>t.reuse?.report&&t.summary?.trim()&&t.date>=from&&t.date<=to).sort((a,b)=>a.date.localeCompare(b.date))
 return lines.length?'\n\n班主任跟进摘要\n'+lines.map(r=>r.date.slice(5)+'　'+r.summary!.trim()).join('\n'):''
}
export function commentNotes(data:AppData,sid:string){
 return data.talks.filter(t=>t.studentId===sid&&t.reuse?.comment&&t.summary?.trim()).sort((a,b)=>b.date.localeCompare(a.date))
}
export function writeForm(prev:AppData,r:TalkRecord|ContactRecord,nextId:string,replaceEdited=false){
 const person=prev.students.find(s=>s.id===r.studentId)
 if(!person)return prev.docDrafts
 const talk='mood' in r
 const form='generic-'+(talk?'25':'26')
 const drafts={...prev.docDrafts}
 const key=Object.keys(drafts).find(k=>drafts[k].form===form&&drafts[k].sourceId===r.id)||nextId
 const old=drafts[key]
 if(old?.edited&&!replaceEdited)return prev.docDrafts
 const date=new Date(r.date+'T12:00'),m=date.getMonth()+1
 const year=date.getFullYear()-(m<9?1:0),term=m===1||m>=9?'一':'二'
 const content=talk?[r.topic,r.content].filter(Boolean).join('。'):r.content
 const rows=talk?[r.date,'',person.name,content,r.followUp]:[person.name,r.date,'',r.method,content,'',r.followUp]
 const value={year,term,classroom:prev.classInfo.className,teacher:prev.classInfo.teacher||'',rows:[rows]}
 drafts[key]={title:[person.name,r.date,talk?r.topic:'家校沟通'].join(' · ').slice(0,80),form,time:stamp(),sourceId:r.id,studentId:r.studentId,value,previous:old?.value}
 return drafts
}
