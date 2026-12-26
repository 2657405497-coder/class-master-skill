import { execFile } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { homedir, tmpdir } from 'node:os'
import { existsSync, lstatSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseArgs } from 'node:util'
import { start } from './server.mjs'

function seed(demo) {
  const data = {
    students:[], attendance:[], leaves:[], conduct:[], grades:[], dormChecks:[], contacts:[], talks:[],
    todos:[], keyDates:[], safetyChecks:[], homework:[], seatPlan:null, dutyGroups:[], comments:[],
    classInfo:{className:demo?'星河班 · 演示':'我的班级',teacher:''}
  }
  if(!demo) return data
  const courses=['语文','数学','英语','物理','历史']
  for(let i=0;i<24;i++){
    const n=String(i+1).padStart(2,'0')
    const s={id:'demo-'+n,name:'同学'+n,studentNo:'S0'+n,gender:i%2?'男':'女',status:'在读',
      phone:'',parentName:'',parentPhone:'',hometown:'',role:'',enrollDate:'',dorm:i>=12?'走读':'示例'+(1+Math.floor(i/6))+'室'}
    data.students.push(s)
    courses.forEach((subject,j)=>{
      if(i===3&&j===1)return
      data.grades.push({id:s.id+'-'+j,studentId:s.id,subject,exam:'期中考试',score:49+(i*17+j*11+3*i*j+40)%52})
    })
  }
  data.classInfo.timetable=Object.fromEntries([1,2,3,4,5].map(d=>[d,courses.map((_,j)=>({period:String(j+1),course:courses[(d+j)%courses.length],teacher:''}))]))
  return data
}

function ensureData(dir,demo) {
  mkdirSync(dir,{recursive:true,mode:0o700})
  if(!lstatSync(dir).isDirectory())throw Error('数据目录异常，请检查本机目录。')
  const file=join(dir,'data.json')
  try {writeFileSync(file,JSON.stringify(seed(demo)),{flag:'wx',mode:0o600,flush:true})}
  catch(e){if(e.code!=='EEXIST')throw e}
}
function open(url) {
  const [command,...args]=process.platform==='win32'?['rundll32.exe','url.dll,FileProtocolHandler',url]:
    process.platform==='darwin'?['open',url]:['xdg-open',url]
  execFile(command,args,{windowsHide:true},e=>{if(e)console.log('请在本机浏览器打开 '+url)})
}
async function main(){
  const {values:v}=parseArgs({options:{
    demo:{type:'boolean'},check:{type:'boolean'},'no-open':{type:'boolean'},
    page:{type:'string'},help:{type:'boolean',short:'h'}
  }})
  const shortcuts={terms:'settings?tab=periods',phone:'settings?tab=share',care:'talks?care=1',returns:'leave?tab=returns',registry:'students?import=registry',duty:'seats?tab=duty'}
  const pages=[...Object.keys(shortcuts),'home','classroom','students','grades','analytics','settings','docs','attendance','reports','homework','comments','seats','notices','todo','talks','parents','leave','dorm','conduct','keydates','review','dashboard','pathways','safety']
  if(v.help) return console.log('node workbench.mjs [--demo] [--page 页面] [--no-open] [--check]\n'+pages.join(', '))
  if(Number(process.versions.node.split('.')[0])<22)throw Error('请安装 Node.js 22 或更高版本。')
  if(v.page&&!pages.includes(v.page))throw Error('页面名称无效，请用 --help 查看。')
  const web=fileURLToPath(new URL('../assets/web/',import.meta.url))
  if(!existsSync(join(web,'index.html')))throw Error('缺少界面文件，请完整解压分享包。')
  const demo=!!v.demo, check=!!v.check, port=check?0:demo?4527:4526
  const page=v.page||(demo?'grades':'home')
  const temp=check?mkdtempSync(join(tmpdir(),'class-master-check-')):null
  const dataDir=join(temp??join(homedir(),'.class-master'),demo?'demo':'data')
  let instance
  try{
    try {instance=await start({port,dataDir,distDir:web,demo})}
    catch(e) {
      if(e.code!=='EADDRINUSE'||check)throw e
      const status=await fetch('http://127.0.0.1:'+port+'/api/health',{redirect:'error',signal:AbortSignal.timeout(2500)}).then(r=>r.json()).catch(()=>null)
      if(status?.app==='class-master-skill'&&status?.version!=='2.0')
        throw Error('旧版工作台仍在运行。请先保存资料、导出文书草稿，关闭旧版启动窗口后再打开新版。')
      if(status?.app!=='class-master-skill'||status?.version!=='2.0'||status?.demo!==demo)
        throw Error('端口 '+port+' 已被其他服务占用。请检查后重试。')
    }
    const base='http://127.0.0.1:'+(instance?.port??port)
    if(instance){
      ensureData(dataDir,demo)
      for(const route of ['/api/health','/api/data',...(check?['/','/api/share','/api/backups','/api/timetable','/api/workspaces','/leave-slip.html']:[])]){
        const r=await fetch(base+route,{redirect:'error',signal:AbortSignal.timeout(6000)})
        if(!r.ok) throw Error('无法读取 '+route+'，请检查本机文件。已有数据不会被重置。')
        if(route==='/api/data'&&check){
          const data=await r.json()
          if(data.students.length!==(demo?24:0)||data.grades.length!==(demo?119:0))throw Error('初始数据异常。')
        }else if(route==='/api/share'&&(await r.json()).enabled)throw Error('初始分享状态异常。')
        else if(!r.bodyUsed)await r.arrayBuffer()
      }
    }
    if(check){
      instance.close()
      return console.log('自检通过。只使用临时'+(demo?'演示':'空白')+'数据。')
    }
    const url=base+'/'+(page==='home'?'':shortcuts[page]??page)
    console.log((demo?'演示班（请勿录入真实信息）':'班主任工作台')+'  '+url)
    if(instance){
      console.log('数据文件夹  '+dataDir+'\n请保留本窗口。退出前等页面显示“已存至本机”，按 Ctrl+C 停止服务。')
      process.once('SIGINT',instance.close)
      process.once('SIGTERM',instance.close)
    }
    if(!v['no-open'])open(url)
  } catch(e) {instance?.close();throw e}
  finally {if(temp)rmSync(temp,{recursive:true,force:true,maxRetries:3})}
}
main().catch(e=>{console.error('启动失败。'+e.message);process.exitCode=1})
