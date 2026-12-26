import type {LeaveNotice, LeaveRequest, LeaveSlot} from './data'

export const slots:LeaveSlot[]=['早读','上午','下午','晚自习','归寝']
const breaks=['00:00','08:00','12:00','18:00','21:00','23:59']
export const presets=[
  ['全天',0,4],['上午半天',0,1],['下午半天',2,2],['晚自习',3,3],['归寝',4,4]
] as const
export type Span=Pick<LeaveNotice,'start'|'end'|'startSlot'|'endSlot'> & {departAt?:string;expectedAt?:string}
export function stamp(d=new Date()){
  const z=(i:number)=>String(i).padStart(2,'0')
  return d.getFullYear()+'-'+z(d.getMonth()+1)+'-'+z(d.getDate())+'T'+z(d.getHours())+':'+z(d.getMinutes())
}
export function from(r:Span){return r.departAt||r.start+'T'+breaks[Math.max(0,slots.indexOf(r.startSlot||'早读'))]}
export function expected(r:Span){return r.end+'T'+breaks[slots.indexOf(r.endSlot||'归寝')+1]}
export function until(r:Span&{returnedAt?:string}){
  const end=r.departAt&&r.expectedAt?r.expectedAt:r.endSlot===undefined||r.endSlot==='归寝'?r.end+'T24:00':expected(r)
  return r.returnedAt&&r.returnedAt<end?r.returnedAt:end
}
export function overlap(r:Span&{studentId:string;id?:string},b:LeaveRequest){
  return b.id!==r.id&&r.studentId===b.studentId&&b.status!=='已驳回'&&from(r)<until(b)&&from(b)<until(r)
}
export function active(r:LeaveRequest,date:string,now=stamp()){
  if(r.status!=='已批准')return false
  if(date===now.slice(0,10))return from(r)<=now&&now<until(r)
  return date+'T24:00'>from(r)&&date+'T00:00'<until(r)
}
export function late(r:LeaveRequest,now=stamp()){
  return r.status==='已批准'&&!r.returnedAt&&!!r.expectedAt&&now>=r.expectedAt
}
export function statusText(r:LeaveRequest,now=stamp()){
  if(r.status!=='已批准')return r.status
  if(r.returnedAt)return '已销假'
  if(late(r,now))return '逾期待核实'
  if(now<from(r))return '即将开始'
  if(!r.expectedAt&&until(r)<=now)return '历史已批'
  return '待销假'
}
export function spanText(r:Span){
  if(r.departAt&&r.expectedAt)return r.departAt.replace('T',' ')+' 离校 · '+r.expectedAt.replace('T',' ')+' 前返校'
  const a=r.startSlot||'早读',b=r.endSlot||'归寝'
  if(r.start!==r.end)return r.start+' '+a+' 至 '+r.end+' '+b
  const name=presets.find(([,i,j])=>slots[i]===a&&slots[j]===b)?.[0]
  return r.start+' · '+(name||(a===b?a:a+'至'+b))
}
export function shareCode(id:string){
  // Non-secret lookup alias, never used for authentication or automatic matching on collisions.
  let n=0;for(const c of id)n=(n*37+c.charCodeAt(0))%1000000
  return 'S'+String(n).padStart(6,'0')
}
export function decodeHandoff(text:string){
  const [prefix,id,start,open,end,close,extra]=text.trim().split(/\s+/)
  if(prefix!=='请假单'||!/^S\d{3,6}$/.test(id)||!slots.includes(open as LeaveSlot)||!slots.includes(close as LeaveSlot)||extra!==undefined)return
  if(![start,end].every(d=>/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d))return
  const row={start,startSlot:open as LeaveSlot,end,endSlot:close as LeaveSlot}
  if(from(row)>=until(row))return
  return {code:id,...row}
}
