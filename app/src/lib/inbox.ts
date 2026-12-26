import type {AppData} from './data'

const same=(a:unknown,b:unknown)=>JSON.stringify(a)===JSON.stringify(b)

// Retry a save only when new pending requests are the entire server-side change.
// Do not rebase local roster changes, leave decisions, replacements or deletions.
export function mergeInbox(saved:AppData,local:AppData,remote:AppData){
 const count=remote.leaves.length-saved.leaves.length
 if(count<1||local.students!==saved.students||local.leaves!==saved.leaves)return null
 const added=remote.leaves.slice(0,count)
 if(!added.every(r=>r.source==='班干部'&&r.status==='待审批'&&!r.returnedAt&&
   saved.students.some(s=>s.id===r.studentId&&s.status==='在读')))return null
 if(!same({...remote,leaves:remote.leaves.slice(count)},saved))return null
 return {...local,leaves:remote.leaves}
}
