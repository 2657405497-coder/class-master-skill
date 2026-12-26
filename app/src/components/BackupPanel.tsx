import {useRef,useState} from 'react'
import {useStore,normalize,today,downloadData} from '@/lib/store'
import type { AppData } from '@/lib/data'
import {toast} from 'sonner'
import {Button} from '@/components/ui/button'
import {Download,Upload,Files,HardDrive,ShieldCheck} from 'lucide-react'
import {Dialog,DialogContent,DialogTitle,DialogDescription,DialogFooter} from '@/components/ui/dialog'
const limit=16*1024*1024
const bytes=(t:string)=>new Blob([t]).size
const clean=(t:string)=>t.replace(/[<>:"/\\|?*]/g,'_').slice(0,60)
async function verify(value:unknown):Promise<AppData>{
  if(!value||typeof value!=='object'||!('attendance' in value)||!('students' in value))throw Error('缺少名册或考勤，请使用完整工作台备份。')
  const data=normalize(value as AppData)
  const raw=JSON.stringify(data)
  if(bytes(raw)>limit)throw Error('压缩空格后仍超过 16 MiB 单学期上限，保留原文件并分学期整理。')
  const res=await fetch('/api/validate',{method:'POST',headers:{'Content-Type':'application/json'},body:raw})
  if(!res.ok)throw Error((await res.json()).error||'备份校验未通过')
  return data
}
function withTerm(data:AppData,term:string){
 const copy={...data,backupTerm:term}
 return bytes(JSON.stringify(copy))<=limit?copy:data
}
const fail=(e:unknown)=>toast.error(e instanceof Error?e.message:'请检查工作台服务')
type Preview={data:AppData;title:string;tag:string}
export default function BackupPanel({legacy}:{legacy?:AppData|null}){
  const {period,data,state,changePeriod,setData,version}=useStore()
  const [busy,set]=useState(false),input=useRef<HTMLInputElement>(null),[preview,show]=useState<Preview|null>(null)
  const [label,edit]=useState(''),[term,setTerm]=useState('')
  const ready=state==='ready'&&!busy
  const size=bytes(JSON.stringify(data)),ratio=size/limit
  async function exportData(all=false){
    set(true)
    try{
      if(!all){
        const content=await verify(withTerm(data,period.term))
        downloadData(content,clean(content.classInfo.className)+'_'+clean(period.term)+'_完整备份')
        toast.success('已按恢复规则校验并导出本学期。')
        return
      }
      const res=await fetch('/api/workspaces')
      if(!res.ok)throw Error('无法读取班级索引。')
      const book=await res.json()
      if(book.revision!==period.revision)throw Error('班级已切换，请重新载入。')
      const Zip=(await import('jszip')).default
      const zip=new Zip()
      let i=0
      for(const item of book.items){
        const file=await fetch('/api/period/'+encodeURIComponent(item.id))
        if(!file.ok)throw Error('无法读取 '+item.name+' 的 '+item.term)
        const d=await verify(withTerm(await file.json(),item.term))
        zip.file(String(++i).padStart(2,'0')+'_'+clean(d.classInfo.className)+'_'+clean(item.term)+'.json',JSON.stringify(d))
      }
      const end=await(await fetch('/api/workspaces')).json()
      if(end.revision!==period.revision)throw Error('导出期间发生班级切换，请重试。')
      zip.file('恢复说明.txt','解压后逐个导入 JSON，选择“另存为新班级”，按文件名填写学期。每份包含当时的完整记录与草稿，不含本机历史版本。请保管好文件。')
      const blob=await zip.generateAsync({type:'blob',compression:'DEFLATE'})
      const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='班级与学期_'+today()+'.zip';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
      toast.success('已校验并导出 '+i+' 份学期备份')
    }catch(e){fail(e)}finally{set(false)}
  }
  async function confirmCheck(raw:unknown,title:string){
    const copy=await verify(raw)
    const savedTerm=typeof copy.backupTerm==='string'?copy.backupTerm.slice(0,60):''
    delete copy.backupTerm
    show({data:copy,title,tag:version});edit((copy.classInfo.className||'我的班级').slice(0,54)+' · 副本');setTerm(savedTerm||period.term)
  }
  async function openFile(file:File){
    set(true)
    try{
      if(file.size>limit*4)throw Error('文件超过 64 MiB 读取上限，请检查是否为解压后的单学期 JSON。')
      await confirmCheck(JSON.parse((await file.text()).replace(/^\uFEFF/,'')),'恢复预演')
    }catch(e){fail(e instanceof SyntaxError?Error('无法解析，请选择完整的 JSON 文件。'):e)}
    finally{set(false)}
  }
  async function copy(){
    if(!preview)return
    set(true)
    try{await changePeriod({action:'restore',name:label,term,data:preview.data})}catch(e){fail(e);set(false)}
  }
  return <>
   <section className="cm-pane"><h2><HardDrive size={19}/>数据备份与迁移</h2>
    <p>{data.classInfo.className} · {period.term} · {data.students.length} 人</p>
    <div className="cm-meter"><i style={{width:Math.min(1,ratio)*100+'%',background:ratio>=.8?'#ce5326':undefined}}/></div>
    <p>已用 {(size/1048576).toFixed(2)} / 16 MiB 。{ratio>=.8?'接近单学期上限，请及时备份并按学期管理。':'备份含个人资料，请妥善保管。'}</p>
    <div className="cm-row">
      <Button disabled={!ready} onClick={()=>exportData()}><Download/>导出完整备份</Button>
      <Button variant="outline" disabled={!ready} onClick={()=>input.current?.click()}><Upload/>导入备份</Button>
      <input ref={input} aria-label="导入班级数据" type="file" hidden accept=".json" onChange={e=>{const f=e.target.files?.[0];if(f)void openFile(f);e.target.value=''}}/>
      <Button variant="outline" disabled={!ready} onClick={()=>exportData(true)}><Files/>全部班级与学期 ZIP</Button>
    </div>
    <p>导入时先预演核对。ZIP 请解压后逐份导入，建议另存为新班级。历史版本仅保存在本机。</p>
    {legacy&&<button className="cm-link" onClick={()=>downloadData(legacy,'旧版缓存')}>另存旧版浏览器缓存</button>}
   </section>
   <HistoryPanel onPreview={confirmCheck}/>
   <Dialog open={!!preview} onOpenChange={v=>{if(!v)show(null)}}><DialogContent>
     <DialogTitle>{preview?.title}</DialogTitle><DialogDescription>已通过结构及容量校验，尚未写入。另存为新班级会保留当前资料。</DialogDescription>
     {preview&&<div className="cm-preview">
       <b>{data.classInfo.className} · {period.term} 与 {preview.data.classInfo.className}</b>
       <p>待导入 { (bytes(JSON.stringify(preview.data))/1048576).toFixed(2) } MiB · 原学期名称可在下方核对。确认替换会沿用当前学期名称。</p>
       {([['students','学生'],['attendance','考勤'],['leaves','请假'],['grades','成绩'],['talks','谈话'],['contacts','家校']] as const).map(([k,l])=><span key={k}>{l} {data[k].length} → {preview.data[k].length}</span>)}
       <span>草稿 {Object.keys(data.docDrafts||{}).length} → {Object.keys(preview.data.docDrafts||{}).length}</span>
       <div className="cm-cols"><label>副本班名<input value={label} maxLength={60} onChange={e=>edit(e.target.value)}/></label><label>副本学期<input maxLength={60} value={term} onChange={e=>setTerm(e.target.value)}/></label></div>
       {version!==preview.tag&&<p>当前班级有变动，请重新预演后再替换。</p>}
     </div>}
     <DialogFooter className="flex-wrap">
       <Button variant="outline" onClick={()=>show(null)}>取消</Button>
       <Button variant="outline" disabled={period.archived||!ready||preview?.tag!==version} onClick={()=>{
        if(!preview||!confirm('将替换当前学期全部资料，原记录会保留在历史版本。确认继续？'))return
        setData(()=>preview.data);show(null)
       }}>确认替换</Button>
       <Button disabled={!ready||!term.trim()||!label.trim()} onClick={copy}>另存为新班级</Button>
     </DialogFooter>
   </DialogContent></Dialog>
  </>
}
type Backup={name:string;time:string;size:number}
import {useEffect} from 'react'
function HistoryPanel({onPreview}:{onPreview:(d:unknown,title:string)=>Promise<void>}){
  const {state}=useStore()
  const [list,set]=useState<Backup[]>([])
  useEffect(()=>{if(state==='ready')fetch('/api/backups').then(async r=>{if(!r.ok)throw Error();set(await r.json())}).catch(()=>toast.error('历史版本读取失败'))},[state])
  return <section className="cm-pane"><h2><ShieldCheck size={19}/>本机历史版本</h2>
    <p>保留当前学期最近 30 次保存前的版本。换电脑前请另存到可靠位置。</p>
    <div className="cm-history">{list.map(b=><div key={b.name} className="cm-head">
     <div>{new Date(b.time).toLocaleString('zh-CN',{hour12:false})}<small> {(b.size/1024).toFixed(1)} KiB</small></div>
     <Button size="sm" variant="outline" onClick={async()=>{try{
       const r=await fetch('/api/backups/'+encodeURIComponent(b.name))
       if(!r.ok)throw Error('原版本不可用，请刷新列表。')
       await onPreview(await r.json(),'历史版本预演')
     }catch(e){fail(e)}}}>预览</Button>
    </div>)}{!list.length&&<small>首次修改保存后将出现历史版本</small>}</div>
  </section>
}
