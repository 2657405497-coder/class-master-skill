import {useState} from 'react'
import {School} from 'lucide-react'
import {useSearchParams} from 'react-router'
import {Button} from '@/components/ui/button'
import {toast} from 'sonner'
import {useStore} from '@/lib/store'
import Periods from '@/components/Periods'
import BackupPanel from '@/components/BackupPanel'
import PhoneShare from '@/components/PhoneShare'

function BasicInfo(){
  const {data,state,setData,period}=useStore()
  const [cls,name]=useState(data.classInfo.className),[teacher,fill]=useState(data.classInfo.teacher||'')
  return <section className="cm-pane"><h2><School size={20}/>班级信息</h2>
    <div className="cm-cols"><label>班级名称<input value={cls} maxLength={60} onChange={e=>name(e.target.value)}/></label>
    <label>班主任姓名<input value={teacher} maxLength={30} onChange={e=>fill(e.target.value)} placeholder="选填"/></label></div>
    <div className="cm-row"><Button disabled={period.archived||!cls.trim()||state!=='ready'} onClick={()=>{setData(prev=>({...prev,classInfo:{...prev.classInfo,className:cls.trim(),teacher:teacher.trim()}}));toast('班级信息已更新')}}>保存班级信息</Button>
    <a className="cm-link" href="/students?import=registry">导入学生学籍 · Excel / CSV</a></div>
  </section>
}
export default function Settings(){
  const [params]=useSearchParams()
  const {data}=useStore()
  const mobile=params.get('tab')==='share'
  return <div className="cm-stack">
   <div><h1 className="text-2xl font-bold">数据与设置</h1><p className="text-sm text-slate-500 mt-1">班级、学期、手机协作与本机备份</p></div>
   {mobile&&<PhoneShare/>}
   <Periods/>
   <div className="cm-settings"><div className="cm-stack">
    <BasicInfo key={data.classInfo.className+':'+data.classInfo.teacher}/>
    {!mobile&&<PhoneShare/>}
   </div><div className="cm-stack"><BackupPanel/></div></div>
  </div>
}
