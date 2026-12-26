// Each teaching period has its own data file and snapshot history.
// The original data.json is never moved, renamed or cleared on upgrade.
import fs from 'node:fs'
import path from 'node:path'
import { randomUUID } from 'node:crypto'

export function openSpaces(root, {dataStore, check, validate, limit, now}) {
  const listFile=path.join(root,'workspace-index.json')
  const folder=path.join(root,'workspaces')
  const validId=id=>id==='original'||typeof id==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(id)
  const clean=(t,max=60)=>typeof t==='string'&&t.trim().length>0&&t.trim().length<=max&&!/[\u0000-\u001F\u007F]/.test(t)
  const initialTerm=()=>{
    const d=new Date(now()),m=d.getMonth()+1,y=d.getFullYear()-(m<9?1:0)
    return y+'—'+(y+1)+' 学年'+(m===1||m>=9?'第一学期':'第二学期')
  }
  function load(){
    if(!fs.existsSync(listFile))return {revision:'first', active:'original',items:[{id:'original',group:'original',name:'',term:initialTerm(),archived:false}]}
    const st=fs.lstatSync(listFile)
    check(st.isFile()&&st.size<=1048576,422,'班级索引异常，请保留本机资料。')
    const list=JSON.parse(fs.readFileSync(listFile,'utf8'))
    check(list&&Array.isArray(list.items)&&validId(list.revision)&&list.items.every(i=>i&&validId(i.id)&&validId(i.group)&&typeof i.name==='string'&&clean(i.term)&&typeof i.archived==='boolean')&&
      list.items.some(i=>i.id===list.active)&&new Set(list.items.map(i=>i.id)).size===list.items.length,422,'学期索引损坏，请保留原文件。')
    return list
  }
  let book=load()
  const pathFor=id=>{
    check(validId(id),400,'无效的班级编号。')
    if(id==='original')return root
    const dir=path.join(folder,id)
    check(fs.lstatSync(folder).isDirectory()&&fs.lstatSync(dir).isDirectory(),422,'班级目录异常。')
    return dir
  }
  const stores=new Map()
  function store(id=book.active){
    check(book.items.some(i=>i.id===id),404,'找不到该班级学期。')
    if(!stores.has(id))stores.set(id,dataStore(pathFor(id),id))
    return stores.get(id)
  }
  function info(){return book.items.find(item=>item.id===book.active)}
  function describe(){
    const current=store().snapshot(false)
    return {...book,items:book.items.map(i=>i.id===book.active?{...i,name:current?.data.classInfo?.className||i.name||'我的班级',count:current?.data.students.length||0}:i)}
  }
  function writable(){
    check(!info().archived,409,'这是只读学期，请切换到当前学期或先解除只读。')
  }
  function guard(expected){
    check(load().revision===book.revision,409,'其他窗口切换了班级，请重新启动工作台。')
    const snap=store().snapshot(false)
    check(snap&&expected===snap.tag,409,'班级记录已经变化，请刷新后重试。')
    return snap.data
  }
  function change(body,expected){
    const current=guard(expected)
    const next=describe()
    const active=next.items.find(i=>i.id===book.active)
    const action=body?.action
    if(action==='switch'){
      check(next.items.some(i=>i.id===body.id),404,'学期不存在。')
      const snap=store(body.id).snapshot(false)
      check(snap,422,'目标学期数据缺失，原班级未切换。')
      next.active=body.id
    } else if(action==='lock'){
      check(typeof body.archived==='boolean',400,'请指定是否只读。')
      active.archived=body.archived
    } else if(action==='rename'){
      check(clean(body.term),400,'请输入学期名，最多 60 字。')
      check(!next.items.some(i=>i.id!==active.id&&i.group===active.group&&i.term===body.term.trim()),409,'本班已有同名学期。')
      active.term=body.term.trim()
    } else {
      check(['class','term','restore'].includes(action),400,'请选择班级操作。')
      const carry=action==='term',copy=action==='restore'
      const name=carry?active.name:body.name
      check(clean(name)&&clean(body.term),400,'请输入班名和学期，分别不超过 60 字。')
      const term=body.term.trim()
      if(carry)check(!next.items.some(i=>i.group===active.group&&i.term===term),409,'这个学期已存在，请直接切换。')
      else check(!next.items.some(i=>i.name===name.trim()&&i.term===term),409,'已有同名班级和学期，请为副本取新名称。')
      const id=randomUUID(), item={id,group:carry?active.group:id,name:name.trim(),term,archived:false}
      const keep=body.retain??{}
      const roster=carry&&keep.roster!==false
      const seed=copy?validate(body.data):{
        students:roster?current.students:[],attendance:[],leaves:[],conduct:[],grades:[],dormChecks:[],contacts:[],talks:[],todos:[],keyDates:[],
        safetyChecks:[],homework:[],comments:[],seatPlan:roster&&keep.seats!==false?current.seatPlan??null:null,
        dutyGroups:roster&&keep.duty!==false?(current.dutyGroups||[]).map(d=>({id:d.id,label:d.label,members:d.members})):[],
        classInfo:carry?{teacher:current.classInfo?.teacher||'',timetable:keep.timetable===false?{}:current.classInfo?.timetable||{}}:{teacher:'',timetable:{}}
      }
      seed.classInfo={...seed.classInfo,className:item.name}
      validate(seed)
      const file=Buffer.from(JSON.stringify(seed))
      check(file.length<=limit,413,'该学期超出单个文件上限，未创建。')
      fs.mkdirSync(folder,{recursive:true,mode:0o700})
      check(fs.lstatSync(folder).isDirectory(),422,'班级存储目录异常。')
      const newDir=path.join(folder,id)
      fs.mkdirSync(newDir,{mode:0o700})
      fs.writeFileSync(path.join(newDir,'data.json'),file,{flush:true,mode:0o600,flag:'wx'})
      if(carry&&body.archivePrevious!==false)active.archived=true
      next.items.push({...item,count:seed.students.length})
      next.active=id
    }
    const index=JSON.stringify({...next,revision:randomUUID()})
    check(Buffer.byteLength(index)<=1048576,413,'班级索引超出容量。')
    const stage=path.join(root,'.'+randomUUID()+'.tmp')
    try{
      fs.writeFileSync(stage,index,{flag:'wx',mode:0o600,flush:true})
      check(load().revision===book.revision,409,'班级索引已更新，请刷新后重试。')
      fs.renameSync(stage,listFile)
    }finally{fs.rmSync(stage,{force:true})}
    book=JSON.parse(index)
    return {active:book.active}
  }
  return {store,describe,change,writable,info,revision:()=>book.revision,checkDisk:()=>check(load().revision===book.revision,409,'班级已切换，请重启窗口。')}
}
