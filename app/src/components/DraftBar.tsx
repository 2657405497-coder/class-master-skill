import {useState} from 'react'
import {Link} from 'react-router'
import {useStore,uid} from '@/lib/store'
import {History,Plus,Trash2} from 'lucide-react'
import type {StoredForm} from '@/lib/data'

import {draftCode} from '@/lib/drafts'
export function DraftPicker({forms}:{forms:{id:number;name:string}[]}){
 const {data,period,setData}=useStore()
 const [search,find]=useState('')
 const name=(d:StoredForm)=>forms.find(f=>draftCode(f.id)===d.form)?.name
 const items=Object.entries(data.docDrafts||{}).filter(([,d])=>name(d)).sort((a,b)=>b[1].time.localeCompare(a[1].time))
 if(!items.length)return null
 return <section className="cm-shelf">
   <div className="cm-head"><b>最近草稿 · {items.length} 份</b><input className="doc-field" type="search" aria-label="搜索草稿" placeholder="按标题或表名搜索" value={search} onChange={e=>find(e.target.value)}/></div>
   <div className="cm-drafts">{items.filter(([,d])=>(d.title+name(d)).includes(search.trim())).map(([key,d])=><div key={key}>
     <Link to={'/docs?form='+d.form.split('-')[1]+'&draft='+key}><strong>{d.title||name(d)}</strong><span>{name(d)} · {d.time.slice(5,16).replace('T',' ')}</span></Link>
     {!period.archived&&<button title="删除此草稿" aria-label={'删除草稿 '+d.title} onClick={()=>{
       if(confirm('删除这份本机草稿？已导出的 Word 文件不受影响。'))setData(prev=>{const drafts={...prev.docDrafts};delete drafts[key];return {...prev,docDrafts:drafts}})
     }}><Trash2 size={15}/></button>}
   </div>)}</div>
 </section>
}
export function DraftBar({formId,title,record,rename,recover,leaving}:{leaving:()=>void;formId:number;title:string;record?:StoredForm;rename:(t:string)=>void;recover:()=>void}){
 const {state,period}=useStore()
 const [newId]=useState(uid)
 return <div className="cm-draft-bar"><label>草稿标题<input className="doc-field" value={record?.title??title} placeholder="为本份记录命名" maxLength={85} disabled={period.archived} onChange={e=>rename(e.target.value)}/></label>
   <div className="cm-head"><small>{period.archived?'历史学期 · 只读':!record?'输入后自动保存':state==='ready'?'已存至本机 '+record.time.slice(11,16):state==='writing'?'正在保存…':'等待处理保存提示'}</small>
   <div className="cm-row">{record?.previous&&!period.archived&&<button type="button" className="cm-link" onClick={recover}><History size={14}/>恢复上一版</button>}
   {!period.archived&&<Link className="cm-link" onClick={e=>{if(!e.ctrlKey&&!e.altKey&&!e.metaKey&&!e.shiftKey&&e.button===0)leaving()}} to={'/docs?form='+formId+'&draft='+newId}><Plus size={15}/>另写一份</Link>}</div></div>
 </div>
}
