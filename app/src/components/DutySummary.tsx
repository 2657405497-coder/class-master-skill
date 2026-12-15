import { Link } from 'react-router'
import { ArrowUpRight, BrushCleaning, ChevronRight, FileSpreadsheet, UserRoundCheck } from 'lucide-react'
import { useStore } from '@/lib/store'
import { dutyForDate, issues, unavailable } from '@/lib/duty'

export function WelcomeClass(){
  return <section className="welcome-class">
    <span><FileSpreadsheet/></span>
    <div><h2>开始使用工作台</h2><p>把学校导出的 Excel 学籍表导进来，核对班级和名单，就能点名、排值日、录成绩。</p></div>
    <Link to="/students?import=registry">导入学生学籍 <ArrowUpRight size={16}/></Link>
    <Link to="/settings">班级设置</Link>
  </section>
}

export function DutySummary({date}:{date:string}){
  const {data,studentById}=useStore()
  const rows=dutyForDate(data.dutyGroups,date)
  const active=new Set(data.students.filter(s=>s.status==='在读').map(s=>s.id))
  const warnings=issues(rows??[],active,unavailable(data,date))
  const count=warnings.filter(Boolean).length
  const href='/seats?tab=duty&date='+date
  const legacy=data.dutyGroups.some(g=>!g.start)
  return <section className="homebox duty-summary">
    <div className="box-title"><h2><BrushCleaning size={18}/>今日卫生值日</h2>
      <Link to={href}>{count?'安排替班':rows?'调整值日':'排值日'}<ChevronRight size={15}/></Link>
    </div>
    {rows?.length?<>{count>0&&<Link to={href} className="duty-flag"><UserRoundCheck size={16}/>{count} 个岗位需要安排，点击查看</Link>}
      <div className="on-duty">{rows.map((m,i)=><Link to={href} data-blocked={!!warnings[i]} key={i}>
        <small>{m.role}</small><strong>{studentById(m.studentId)?.name||'待安排'}</strong>
        {warnings[i]&&m.studentId&&<em>{warnings[i]}</em>}</Link>)}</div>
    </>:<p>{legacy?'已有轮值名单。绑定第一周日期后，即可查看今天的值日。':rows?'今天未安排岗位。':'今天还没有排班。设置轮值后，这里会提示请假和空缺岗位。'}</p>}
  </section>
}
