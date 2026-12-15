import { useEffect, useRef, useState } from 'react'
import { Download, Upload, RotateCcw, ShieldCheck, School, QrCode, Copy, HardDrive, WifiOff, History } from 'lucide-react'
import { toast } from 'sonner'
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Dialog, DialogContent, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog'
import { useStore, downloadData, normalize } from '@/lib/store'
import { seedData, type AppData } from '@/lib/data'
import QRCode from '@/lib/qr'
type Backup={name:string;time:string;size:number}
type Share={enabled:boolean;urls:string[];expiresAt?:string}
async function request(path:string,init?:RequestInit){
  const res=await fetch('/api/'+path,init)
  const result=await res.json()
  if(!res.ok)throw Error(result.error||'操作失败')
  return result
}
function code(text:string){
  const qr=new QRCode(0,0);qr.addData(text);qr.make()
  const n=qr.getModuleCount()
  let path=''
  for(let y=0;y<n;y++)for(let x=0;x<n;x++)if(qr.isDark(y,x))path+='M'+x+' '+y+'h1v1h-1z'
  return <svg viewBox={'-4 -4 '+(n+8)+' '+(n+8)} width="216" className="mx-auto bg-white rounded-lg" role="img" aria-label="班干部临时登录二维码" shapeRendering="crispEdges"><path d={path} fill="black"/></svg>
}
function ShareCard(){
  const [share,set]=useState<Share>({enabled:false,urls:[]}),[selected,pick]=useState(0),[busy,wait]=useState(false)
  useEffect(()=>{
    let mounted=true
    const refresh=()=>request('share').then(s=>{if(mounted)set(s)}).catch(()=>{if(mounted)toast.error('无法获取分享状态')})
    void refresh()
    const timer=setInterval(refresh,20000)
    return ()=>{mounted=false;clearInterval(timer)}
  },[])
  async function change(enabled:boolean){
    wait(true)
    try{
      const result=await request('share',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({enabled})})
      set(result);pick(0);toast.success(enabled?'临时分享已开启':'分享已关闭，原链接已失效')
    }catch(e){toast.error(e instanceof Error?e.message:'分享失败')}
    finally{wait(false)}
  }
  const link=share.urls[selected]||share.urls[0]
  return <Card id="sharing"><CardHeader><CardTitle className="flex items-center gap-2 text-base"><QrCode size={19}/>班干部手机端</CardTitle></CardHeader>
    <CardContent className="space-y-4 text-sm text-slate-600 leading-relaxed">
      <p>班干部可在同一局域网扫码，登记当天考勤和未结作业。学生联系方式、家校记录、谈话内容和成绩仅教师端可见。</p>
      <div className="bg-orange-50 rounded-xl p-3 text-xs leading-relaxed text-orange-900">仅在可信 Wi-Fi 下使用。局域网连接使用 HTTP，持链接者可访问班干部端。两小时后自动关闭，也可随时手动关闭。</div>
      {share.enabled&&link?<div className="space-y-3 text-center">
        {share.urls.length>1&&<select className="rounded-lg p-2 border" aria-label="选择网络" value={selected} onChange={e=>pick(Number(e.target.value))}>{share.urls.map((u,i)=><option key={u} value={i}>{new URL(u).hostname}</option>)}</select>}
        {code(link)}
        <p className="text-xs">于 {new Date(share.expiresAt!).toLocaleString('zh-CN',{hour12:false})} 失效</p>
        <div className="flex flex-wrap gap-2 justify-center"><Button variant="outline" disabled={busy} onClick={()=>navigator.clipboard.writeText(link).then(()=>toast.success('链接已复制')).catch(()=>toast.error('复制失败，请直接扫码'))}><Copy/>复制链接</Button>
        <Button variant="outline" disabled={busy} onClick={()=>change(true)}>更换二维码</Button>
        <Button disabled={busy} onClick={()=>change(false)}><WifiOff/>关闭分享</Button></div></div>:<Button disabled={busy} onClick={()=>change(true)}><QrCode/>开启临时分享</Button>}
    </CardContent></Card>
}
export default function Settings(){
  const {data,setData,state}=useStore()
  const [cls,name]=useState(data.classInfo.className),[teacher,fill]=useState(data.classInfo.teacher||'')
  const [list,setList]=useState<Backup[]>([]),[preview,show]=useState<{data:AppData;title:string}|null>(null)
  const input=useRef<HTMLInputElement>(null)
  const mobileFirst=new URLSearchParams(location.search).get('tab')==='share'
  useEffect(()=>{if(state==='ready') request('backups').then(setList).catch(()=>toast.error('自动备份列表读取失败'))},[state])
  async function check(raw:unknown,title:string){
    try{
      if(!raw||typeof raw!=='object'||!('attendance' in raw)||!('students' in raw))throw Error()
      const data=normalize(raw as AppData)
      await request('validate',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)})
      show({title,data})
    }catch{toast.error('请使用工作台导出的完整 JSON 备份')}
  }
  async function openFile(file:File){
    try{
      if(file.size>16*1024*1024)throw Error()
      check(JSON.parse((await file.text()).replace(/^\uFEFF/,'')),'从文件恢复')
    }catch{toast.error('请检查文件大小和 JSON 格式')}
  }
  return <div className="space-y-5">
    <div><h1 className="text-2xl font-bold">数据与设置</h1><p className="mt-1 text-sm text-slate-500">班级资料、手机分享与本机备份</p></div>
    <div className="grid xl:grid-cols-[1.25fr_1fr] gap-5 items-start">
      <div className="space-y-5">
        {mobileFirst&&<ShareCard/>}
        <Card><CardHeader><CardTitle className="flex items-center gap-2 text-base"><School size={19}/>班级信息</CardTitle></CardHeader>
          <CardContent className="space-y-4"><div className="grid sm:grid-cols-2 gap-4 text-sm">
            <label>班级名称<Input value={cls} maxLength={60} onChange={e=>name(e.target.value)} className="mt-2"/></label>
            <label>班主任姓名<Input value={teacher} maxLength={30} onChange={e=>fill(e.target.value)} className="mt-2" placeholder="选填"/></label></div>
            <Button disabled={!cls.trim()||state!=='ready'} onClick={()=>{setData(prev=>({...prev,classInfo:{...prev.classInfo,className:cls.trim(),teacher:teacher.trim()}}));toast('班级信息已更新')}}>保存班级信息</Button>
            <a className="block font-semibold text-emerald-800 hover:underline" href="/students?import=registry">导入学生学籍 · Excel / CSV →</a>
          </CardContent></Card>
        <Card><CardHeader><CardTitle className="flex items-center gap-2 text-base"><HardDrive size={19}/>数据备份与迁移</CardTitle></CardHeader>
          <CardContent className="space-y-4 text-sm"><p className="text-slate-600 leading-relaxed">当前工作台保存着 {data.students.length} 名学生的资料。导出的文件包含个人信息，请妥善保管。</p>
            <div className="flex gap-2 flex-wrap"><Button onClick={()=>downloadData(data)}><Download/>导出完整备份</Button><Button variant="outline" onClick={()=>input.current?.click()}><Upload/>导入备份</Button>
            <input ref={input} aria-label="导入班级数据" type="file" hidden accept=".json" onChange={e=>{const f=e.target.files?.[0];if(f)void openFile(f);e.target.value=''}}/></div>

            <details className="border-t pt-4"><summary className="cursor-pointer text-slate-500">学期归档与清空</summary>
              <p className="my-3 text-slate-600">先导出完整备份。新学期可保留名册、座位、值日和班级设置，清空其他业务记录。</p>
              <Button variant="outline" onClick={()=>{downloadData(data,'学期归档');show({title:'开始新学期',data:{...seedData(),students:data.students,classInfo:data.classInfo,seatPlan:data.seatPlan,dutyGroups:data.dutyGroups}})}}>归档并预览新学期</Button></details>
          </CardContent></Card>
      </div>
      <div className="space-y-5">
        {!mobileFirst&&<ShareCard/>}
        <Card><CardHeader><CardTitle className="flex items-center gap-2 text-base"><History size={19}/>本机历史版本</CardTitle></CardHeader>
          <CardContent><p className="text-sm leading-relaxed text-slate-600 mb-3">每次保存前自动留存旧版本，最近 30 份可在此恢复。建议定期另存到其他设备。</p>
            <div className="max-h-72 overflow-y-auto">{list.map(b=><div className="flex gap-2 items-center border-t py-3 text-sm" key={b.name}>
              <div>{new Date(b.time).toLocaleString('zh-CN',{hour12:false})}<small className="block text-slate-500">{(b.size/1024).toFixed(1)} KB</small></div>
              <Button className="ml-auto" variant="outline" size="sm" onClick={()=>request('backups/'+encodeURIComponent(b.name)).then(obj=>check(obj,'恢复历史版本')).catch(()=>toast.error('请刷新备份列表'))}><RotateCcw/>预览</Button></div>)}
              {list.length===0&&<p className="flex items-center gap-2 text-sm text-emerald-700"><ShieldCheck size={16}/>首次保存后将出现历史版本</p>}</div>
          </CardContent></Card>
      </div>
    </div>
    <Dialog open={!!preview} onOpenChange={v=>{if(!v)show(null)}}><DialogContent>
      <DialogTitle>{preview?.title}</DialogTitle><DialogDescription>确认后将替换当前班级的全部数据。本机保留保存前的版本。</DialogDescription>
      {preview&&<div className="rounded-xl bg-stone-50 p-4 text-sm leading-loose">
        <b>{preview.data.classInfo.className}</b>
        {([['students','学生'],['attendance','考勤'],['grades','成绩'],['todos','待办'],['talks','谈话'],['contacts','家校沟通']] as const).map(([key,label])=><p key={key}>{label} {data[key].length} → {preview.data[key].length}</p>)}
      </div>}
      <DialogFooter><Button variant="outline" onClick={()=>show(null)}>取消</Button><Button disabled={state!=='ready'} onClick={()=>{
        if(!preview||!confirm('请再次确认，是否用预览内容替换当前数据？'))return
        setData(()=>preview.data);name(preview.data.classInfo.className);fill(preview.data.classInfo.teacher);show(null)
      }}>确认替换</Button></DialogFooter>
    </DialogContent></Dialog>
  </div>
}
