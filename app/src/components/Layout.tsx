import { useEffect, useState } from 'react'
import { NavLink, Link, Outlet, useLocation, useNavigate } from 'react-router'
import {
  LayoutDashboard, Users, CalendarCheck, FileCheck2, Medal, GraduationCap, BedDouble, PhoneCall, MessagesSquare, ListTodo,
  School, Menu, X, CalendarClock, BarChart3, Compass, Megaphone, ShieldAlert, ClipboardList, Settings, Newspaper, Sparkles,
  Armchair, BookOpenCheck, House, Search, Files, ChevronDown, ChevronRight, HardDrive, PanelLeft, Bell, QrCode, ArrowUpRight, LoaderCircle,
  BookOpen, BookMarked, ContactRound, CircleCheckBig, type LucideIcon
} from 'lucide-react'
import { useStore, today } from '@/lib/store'
import { isCadreMode } from '@/lib/mode'
import { Dialog,DialogContent,DialogTitle,DialogDescription } from '@/components/ui/dialog'
import './layout.css'

type Item=[string,string,LucideIcon,string?]
const top:Item[]=[['/','今日工作台',House,'首页 总览'],['/classroom','我的教室',School,'点名 座位'],['/students','学生档案',Users,'花名册 名单 导入学籍 学籍信息'],['/attendance','考勤管理',CalendarCheck,'签到 出勤'],['/todo','工作日志',ListTodo,'待办 提醒'],['/dashboard','数据看板',LayoutDashboard,'统计']]
const sections:{name:string,icon:LucideIcon,items:Item[]}[]=[
  {name:'班级事务',icon:BookOpen,items:[['/leave','请假与销假',FileCheck2],['/homework','作业催交',BookOpenCheck],['/conduct','德育量化',Medal,'加减分 奖惩'],['/dorm','宿舍管理',BedDouble],['/seats','座位与值日',Armchair,'卫生 打扫 替班 调班 轮值'],['/keydates','节点提醒',CalendarClock,'日程 日历']]},
  {name:'教学与成长',icon:GraduationCap,items:[['/grades','成绩管理',GraduationCap,'分数 导入 Excel excel 成绩表 热力图'],['/analytics','学情分析',BarChart3],['/comments','批量评语',Sparkles],['/pathways','升学规划',Compass],['/talks','谈心谈话',MessagesSquare]]},
  {name:'家校与安全',icon:ContactRound,items:[['/parents','家校沟通',PhoneCall,'家长 联系'],['/notices','通知中心',Megaphone],['/safety','安全应急',ShieldAlert]]},
  {name:'报告与文书',icon:BookMarked,items:[['/reports','班级报告',Newspaper,'日报 周报 月报'],['/docs','行政文书',Files,'模板 材料'],['/review','期末复盘',ClipboardList]]},
]
const modules:Item[]=[...top,...sections.flatMap(g=>g.items),['/settings','数据与设置',Settings,'班级切换 学期 备份 还原 班干部 二维码']]
function Finder({open,close}:{open:boolean;close:()=>void}){
  const {data}=useStore(), navigate=useNavigate()
  const [input,setInput]=useState(''),[pos,select]=useState(0)
  const q=input.trim().toLowerCase()
  const results:Item[]=[...modules.filter(([,label,,kw])=>(label+' '+(kw||'')).toLowerCase().includes(q)),
    ...(!q?[]:data.students.filter(s=>[s.name,s.studentNo].some(v=>v?.toLowerCase().includes(q))).map(s=>['/students?student='+encodeURIComponent(s.id),s.name,Users,s.studentNo||'学生档案'] as Item))]
  function go(to:string){close();navigate(to)}
  return <Dialog open={open} onOpenChange={o=>{if(!o)close()}}>
    <DialogContent className="finder" onKeyDown={e=>{
      if(e.nativeEvent.isComposing || !results.length)return
      if(e.key==='Enter'&&results[pos]){e.preventDefault();go(results[pos][0])}
      if(['ArrowDown','ArrowUp'].includes(e.key)){e.preventDefault();const n=(pos+(e.key==='ArrowDown'?1:-1)+results.length)%results.length;select(n);document.getElementById('find-'+n)?.scrollIntoView({block:'nearest'})}
    }}>
      <DialogTitle className="sr-only">全局搜索</DialogTitle>
      <label><Search size={19}/><input autoFocus aria-label="搜索学生或功能" value={input} onChange={e=>{setInput(e.target.value);select(0)}} placeholder="输入姓名、学号或功能名称"/></label>
      <DialogDescription>{q?'找到 '+results.length+' 项':'全部功能'} · ↑ ↓ 选择，回车打开</DialogDescription>
      <div>{results.map(([to,label,Icon,kw],i)=><button type="button" id={'find-'+i} key={to} onMouseMove={()=>select(i)} aria-current={pos===i} onClick={()=>go(to)}><Icon size={17}/>{label}<small>{to.startsWith('/students?')?kw:''}</small><ArrowUpRight size={15}/></button>)}
      {!results.length&&<p className="text-center py-8 text-sm text-slate-500">没有匹配的学生或功能</p>}</div>
    </DialogContent>
  </Dialog>
}
function Saved(){
  const {state}=useStore()
  return <span className={'saved '+state} role="status">{state==='writing'?<LoaderCircle className="animate-spin" size={15}/>:state==='ready'?<CircleCheckBig size={15}/>:<HardDrive size={15}/>}{{ready:'已存至本机',writing:'保存中',offline:'连接中断',conflict:'版本冲突',loading:'读取中',failed:'未保存'}[state]}</span>
}
export default function Layout(){
  const {data,demo,period}=useStore(), {pathname}=useLocation()
  const [drawer,open]=useState(false),[compact,collapse]=useState(false),[finder,find]=useState(false)
  const activeGroup=sections.find(s=>s.items.some(([path])=>path===pathname))
  const [expanded,expand]=useState(activeGroup?.name??'班级事务')
  const title=modules.find(([to])=>to===pathname)?.[1]||'班主任工作台'
  const cadre=isCadreMode()
  useEffect(()=>{window.scrollTo(0,0);document.title=(cadre?'班干部端':title)+' · 班主任工作台 · 分享版'
    const pending = requestAnimationFrame(()=>{ if(activeGroup) expand(activeGroup.name); open(false) })
    return ()=>cancelAnimationFrame(pending)
  },[pathname,title,activeGroup,cadre])
  useEffect(()=>{
    function key(e:KeyboardEvent){
      if(!cadre&&(e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'){e.preventDefault();find(true);open(false)}
      if(e.key==='Escape')open(false)
    }
    addEventListener('keydown',key);return()=>removeEventListener('keydown',key)
  },[cadre])
  if(cadre)return <><header className="cadre-top"><img src="/mark.svg" width={30} alt=""/>{data.classInfo.className} · 班干部端 <Saved/></header><main className="p-3"><Outlet/></main></>
  const pending=data.todos.filter(t=>!t.done&&t.date<=today()).length+data.leaves.filter(s=>s.status==='待审批').length+data.safetyChecks.filter(s=>!s.rectified&&s.result==='需整改').length
  const link=([path,label,Icon]:Item)=><NavLink key={path} to={path} end onClick={()=>open(false)}><Icon/>{label}</NavLink>
  return <div className={'shell'+(drawer?' drawer':'')+(compact?' folded':'')}>
    <button aria-label="关闭侧栏" className="scrim" onClick={()=>open(false)}/>
    <aside className="rail">
      <div className="brand"><Link to="/"><img src="/mark.svg" alt="" width={34}/>班主任工作台 <em>分享版</em></Link><button onClick={()=>open(false)} aria-label="关闭菜单"><X size={19}/></button></div>
      <nav>
        <h3>常用</h3>{top.map(link)}
        <h3>全部应用</h3>
        {sections.map(({name,icon:Icon,items})=><section key={name}><button onClick={()=>expand(expanded===name?'':name)} aria-expanded={expanded===name}><Icon/>{name}<ChevronDown className="chev"/></button>
          {expanded===name&&<div>{items.map(link)}</div>}</section>)}
      </nav>
      <footer>{link(modules[modules.length-1])}</footer>
    </aside>
    <header className="appbar">
      <button className="mobile-nav tool" onClick={()=>open(true)} aria-label="打开菜单"><Menu/></button>
      <button className="desktop-nav tool" onClick={()=>collapse(!compact)} aria-label="切换侧栏"><PanelLeft/></button>
      <Link to="/settings?tab=classes" title={period.term+" · 切换班级"} className="class-label cm-switch">{data.classInfo.className} ⌄</Link><ChevronRight size={14} className="crumb"/><strong>{title}</strong>
      <button className="open-find" aria-label="搜索学生或功能" onClick={()=>find(true)}><Search size={17}/><span>搜索学生、功能</span><kbd>Ctrl K</kbd></button>
      <Saved/>
      <Link to="/settings?tab=share" className="tool" title="班干部扫码登录" aria-label="班干部分享"><QrCode/></Link>
      <Link to="/?focus=agenda" className="tool" aria-label="查看今日事项" title={'待办与审批 '+pending+' 项'}><Bell/>{pending>0&&<i/>}</Link>
      <Link to="/settings" className="avatar" aria-label="班级信息">{data.classInfo.teacher?.slice(0,1)||'师'}</Link>
    </header>
    <main className="workspace"><div className="page">{period.archived&&<div className="cm-readonly">正在查阅 {period.term} · 只读学期，不会写入修改。<Link to="/settings?tab=classes">切换或解除只读</Link></div>}{demo&&<div className="mb-4 rounded-xl px-4 py-2 text-sm bg-amber-50 text-amber-900">这是独立的演示班，请只使用虚拟资料。正式使用请关闭演示窗口，再运行 start.cmd。</div>}<Outlet/></div></main>
    {finder&&<Finder open close={()=>find(false)}/>}
  </div>
}
