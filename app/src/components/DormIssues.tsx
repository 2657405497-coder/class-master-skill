import {useState} from 'react'
import {useStore,today} from '@/lib/store'
import {outstanding} from '@/lib/care'
import {shiftDay} from '@/pages/rollCore'
import {ClipboardCheck} from 'lucide-react'
import {Button} from '@/components/ui/button'
import type {DormCheck} from '@/lib/data'
import {toast} from 'sonner'

function Issue({row}:{row:DormCheck}){
 const {setData,period}=useStore()
 const [note,write]=useState(row.resolution||'')
 const due=row.dueDate||shiftDay(row.date,3)
 function patch(value:Partial<DormCheck>){
   setData(d=>({...d,dormChecks:d.dormChecks.map(c=>c.id===row.id?{...c,...value}:c)}))
 }
 return <div className="cm-issue">
   <div className="cm-head"><strong>{row.dorm} · {row.date}</strong><span className={'cm-status '+(row.checkedAt?'ok':due<today()?'late':'')}>{row.checkedAt?'已复查 '+row.checkedAt:due<today()?'已到期':'待复查'}</span></div>
   <p>{row.issue}</p>
   {row.checkedAt?<div className="cm-head"><p>结果 · {row.resolution}</p>
    <button disabled={period.archived} className="cm-link" onClick={()=>{if(confirm('将此项重新列入待复查？'))patch({checkedAt:undefined})}}>重新打开</button></div>:
    <><label>复查期限<input disabled={period.archived} type="date" value={due} min={row.date} onChange={e=>{if(e.target.value>=row.date)patch({dueDate:e.target.value})}}/></label>
    <label>复查结果<input disabled={period.archived} placeholder="记录处理情况" maxLength={240} value={note} onChange={e=>write(e.target.value)} onBlur={()=>{if(note!==row.resolution&&note.trim())patch({resolution:note.trim()})}}/></label>
    <Button size="sm" variant="outline" disabled={period.archived} onClick={()=>{if(!note.trim())return toast('请先填写复查结果');patch({resolution:note.trim(),checkedAt:today(),dueDate:due});toast.success('已记录复查结果')}}>复查通过</Button></>}
 </div>
}
export default function DormIssues(){
 const {data}=useStore()
 const [history,show]=useState(false)
 const open=outstanding(data),done=data.dormChecks.filter(r=>r.checkedAt)
 return <section className="cm-pane"><h2><ClipboardCheck size={19}/>整改清单</h2><p>待复查项跨周保留。默认检查后 3 天复查，可逐项调整。</p>
  <div className="cm-preset"><button aria-pressed={!history} onClick={()=>show(false)}>待复查 {open.length}</button>
   <button aria-pressed={history} onClick={()=>show(true)}>已完成 {done.length}</button></div>
   {(history?done:open).map(r=><Issue key={r.id} row={r}/>)}
   {!(history?done:open).length&&<p>没有相关记录</p>}
 </section>
}
