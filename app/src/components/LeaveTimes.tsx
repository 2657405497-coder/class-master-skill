import {slots,presets,from,until} from '@/lib/leave'
import type { Span } from '@/lib/leave'
export function LeaveTimes({value,onChange,min,max}:{value:Span;onChange:(v:Span)=>void;min?:string;max?:string}){
  const {start,end,startSlot='早读',endSlot='归寝'}=value
  const patch=(v:Partial<Span>)=>onChange({start,end,startSlot,endSlot,...v})
  return <div className="cm-fields cm-time">
    <div className="cm-preset">{presets.map(([name,i,j])=>
      <button type="button" key={name} aria-pressed={startSlot===slots[i]&&endSlot===slots[j]} onClick={()=>patch({startSlot:slots[i],endSlot:slots[j]})}>{name}</button>)}</div>
    <div className="cm-dates"><label>开始日期<input type="date" required value={start} min={min} max={max} onChange={e=>patch({start:e.target.value,end:end<e.target.value||start===end?e.target.value:end})}/></label>
      <label>开始时段<select value={startSlot} onChange={e=>patch({startSlot:slots[e.target.selectedIndex]})}>{slots.map(x=><option key={x}>{x}</option>)}</select></label>
      <label>结束日期<input type="date" required value={end} min={start||min} max={max} onChange={e=>patch({end:e.target.value})}/></label>
      <label>结束时段<select value={endSlot} onChange={e=>patch({endSlot:slots[e.target.selectedIndex]})}>{slots.map(x=><option key={x}>{x}</option>)}</select></label></div>
    {start&&end&&from(value)>=until(value)&&<p className="cm-error">结束时段不能早于开始时段</p>}
    <small>按首日开始和末日结束计算。早读至 08:00，上午至 12:00，下午至 18:00，晚自习至 21:00，其后为归寝。</small>
  </div>
}
