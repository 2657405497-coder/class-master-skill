// Run with node --test server.test.mjs. All listeners are on loopback, all data is synthetic.
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import http from 'node:http'
import {start} from '../skills/class-master/scripts/server.mjs'

const day = '2026-11-25'
const yesterday = '2026-11-24'
const tomorrow = '2026-11-26'
const openTask = {id:'work', subject:'测验', title:'练习', note:'private homework', deadline:day, done:false, createdAt:yesterday,
  missingIds:['a','c'], lateIds:[]}
function sample() {
  return {
    students:[{id:'a',name:'同学甲',status:'在读',phone:'private phone'}, {id:'b',name:'同学乙',status:'在读',parentName:'private parent'},
      {id:'c',name:'private absent',status:'休学'}],
    attendance:[
      {id:'old',date:yesterday,studentId:'a',status:'迟到'},{id:'other',date:day,studentId:'c',status:'病假'},
      {id:'present',date:day,studentId:'a',status:'出勤',details:'private details'},
    ],
    leaves:[{id:'l1',studentId:'b',type:'事假',start:day,end:tomorrow,status:'已批准',reason:'private reason'}],
    conduct:[],grades:[{id:'g',studentId:'a',exam:'private test',subject:'语文',score:67}],dormChecks:[],
    contacts:[],talks:[],todos:[],keyDates:[],safetyChecks:[],
    homework:[structuredClone(openTask),{...openTask,id:'done',done:true,title:'private homework'}],
    seatPlan:{rows:2,cols:2,seats:['a','b','c',''],createdAt:yesterday,note:'private seat'},
    dutyGroups:[],comments:[],
    classInfo:{className:'测试班',teacher:'private teacher',timetable:{1:[{period:'1',course:'测试',teacher:'private teacher'}]}},
    customField:'private data',
  }
}
async function fixture(t,config={}) {
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'class-test-'))
  const dataDir=path.join(root,'data'), distDir=path.join(root,'dist')
  const file=path.join(dataDir,'data.json'), scheduleFile=path.join(root,'timetable.json')
  const schedule={1:[{period:'测试',course:'语文',teacher:'private staff'}]}
  fs.mkdirSync(dataDir); fs.mkdirSync(path.join(distDir,'assets'),{recursive:true})
  fs.writeFileSync(path.join(distDir,'index.html'),'<h1>测试工作台</h1>')
  fs.writeFileSync(path.join(distDir,'assets','test-smoke.js'),'/* test */')
  fs.writeFileSync(file,JSON.stringify(sample(),null,2))
  fs.writeFileSync(scheduleFile,JSON.stringify(schedule))
  const clock = {n:new Date(2026,10,25,10).getTime()}
  const server=await start({port:0,dataDir,distDir,scheduleFile,addresses:()=>['127.0.0.1'],now:()=>clock.n,...config})
  t.after(()=>{
    server.close()
    // Only delete the temporary fixture created above.
    assert.equal(path.dirname(root),path.resolve(os.tmpdir()))
    assert.ok(path.basename(root).startsWith('class-test-'))
    fs.rmSync(root,{recursive:true,force:true,maxRetries:3})
  })
  const url='http://127.0.0.1:'+server.port
  const get=(route,headers={})=>fetch(url+route,{headers})
  const read=async()=>{
    const r=await get('/api/data')
    assert.equal(r.status,200)
    return {tag:r.headers.get('etag'),data:await r.json()}
  }
  const submit=(value,tag)=>post(url+'/api/data',value,tag?{'If-Match':tag}:{})
  const setShare=enabled=>post(url+'/api/share',{enabled,scope:'duty'})
  const mobile=async()=>{
    const share=await (await setShare(true)).json()
    assert.equal(share.enabled,true)
    const link=new URL(share.urls[0])
    assert.equal(link.hostname,'127.0.0.1')
    assert.equal(link.searchParams.get('mode'),'cadre')
    const paired=await post(link.origin+'/api/pair',{pin:share.pin,invite:new URLSearchParams(link.hash.slice(1)).get('invite')})
    assert.equal(paired.status,200)
    const auth={Authorization:'Bearer '+(await paired.json()).token}
    const route=link.origin+'/api/data'
    const response=await fetch(route,{headers:auth})
    assert.equal(response.status,200)
    const tag=response.headers.get('etag')
    return {link,auth,tag,view:await response.json(),save:(value,match=tag)=>post(route,value,{...auth,'If-Match':match})}
  }
  return {url,file,scheduleFile,schedule,clock,read,submit,get,mobile,setShare}
}
const post=(route,value,headers={})=>fetch(route,{method:'POST',headers:{'Content-Type':'application/json',...headers},body:JSON.stringify(value)})

test('教师使用本机静态页面、课程表、健康检查和原始数据',async t=>{
  const {get,url,read,file,scheduleFile,schedule}=await fixture(t)
  const raw=fs.readFileSync(file,'utf8')
  assert.deepEqual(await (await get('/api/health')).json(),{app:'class-master-skill',version:'2.0',demo:false})
  assert.deepEqual(await (await get('/api/timetable')).json(),schedule)
  fs.unlinkSync(scheduleFile)
  assert.deepEqual(await (await get('/api/timetable')).json(),{})
  const app=await get('/classroom')
  assert.equal(app.status,200); assert.match(await app.text(),/测试工作台/)
  assert.match((await get('/assets/test-smoke.js')).headers.get('content-type'),/javascript/)
  assert.equal((await get('/data/data.json')).status,404)
  assert.equal((await get('/server.mjs')).status,404)
  const {data,tag}=await read()
  assert.deepEqual(data,sample())
  assert.match(tag,/^"[a-f0-9]{64}"$/)
  assert.equal((await get('/api/data',{'If-None-Match':tag})).status,304)
  assert.equal(await (await get('/api/data')).text(),raw)
  assert.equal((await fetch(url.replace('127.0.0.1','localhost')+'/api/health')).status,200)
  assert.deepEqual(await (await get('/api/backups')).json(),[])
  assert.deepEqual(await (await get('/api/share')).json(),{enabled:false,urls:[]})
})

test('分享版不提供学校私有材料',async t=>{
  const {get}=await fixture(t)
  assert.equal((await get('/api/school/catalog.json')).status,404)
})

test('拒绝外部站点、无效地址、无效令牌与非 JSON 写入',async t=>{
  const {url,get}=await fixture(t)
  assert.equal((await get('/api/data',{Origin:'https://example.invalid'})).status,403)
  assert.equal((await get('/api/data',{Authorization:'Bearer missing'})).status,401)
  assert.equal((await fetch(url+'/api/data',{method:'POST',body:'{}'})).status,415)
  const status=await new Promise((resolve,reject)=>{
    http.get(url+'/api/data',{headers:{Host:'example.invalid'}},r=>{r.resume();resolve(r.statusCode)}).on('error',reject)
  })
  assert.equal(status,403)
  const malformed=await fetch(url+'/api/data',{method:'POST',headers:{'Content-Type':'application/json'},body:'{{'})
  assert.equal(malformed.status,400)
  assert.equal((await post(url+'/api/share',{enabled:true,padding:' '.repeat(1200)})).status,413)
  assert.equal((await get('/api/health')).status,200)
})

test('旧版本、结构异常、重复编号均不会写入，空名册可合法保存',async t=>{
  const {file,get,read,submit}=await fixture(t)
  const raw=fs.readFileSync(file,'utf8')
  const {data,tag}=await read()
  assert.equal((await submit(data)).status,428)
  assert.equal((await submit(data,'"stale"')).status,409)
  for (const invalid of [null,{students:[]},{...data,students:[data.students[0],data.students[0]]},
    {...data,grades:[{...data.grades[0],score:null}]},{...data,seatPlan:{rows:2,cols:6,seats:[1]}},
    {...data,classInfo:{...data.classInfo,timetable:{1:[null]}}}]) {
    assert.equal((await submit(invalid,tag)).status,422)
  }
  assert.equal((await submit(data,tag)).headers.get('ETag'),tag)
  assert.equal(fs.readFileSync(file,'utf8'),raw)
  assert.deepEqual(await (await get('/api/backups')).json(),[])
  const blank=Object.fromEntries(Object.entries(data).map(([k,v])=>[k,Array.isArray(v)?[]:v]))
  blank.seatPlan=null
  assert.equal((await submit(blank,tag)).status,200)
  assert.deepEqual((await read()).data.students,[])
})

test('同版本并发仅一次成功，手工文件编辑不会被旧页面覆盖',async t=>{
  const {read,get,file,submit}=await fixture(t)
  const {tag,data}=await read()
  const responses=await Promise.all(['甲','乙'].map(teacher=>submit({...data,classInfo:{...data.classInfo,teacher}},tag)))
  assert.deepEqual(responses.map(r=>r.status).sort(),[200,409])
  const saved=responses.find(r=>r.ok)
  assert.deepEqual(await saved.json(),{ok:true})
  const next=await read()
  assert.notEqual(next.tag,tag)
  assert.equal(next.tag,saved.headers.get('etag'))
  fs.writeFileSync(file,JSON.stringify({...data,customField:'external'}))
  assert.equal((await submit(data,next.tag)).status,409)
  assert.equal((await read()).data.customField,'external')
  assert.equal((await (await get('/api/backups')).json()).length,1)
})

test('只保留最近 30 份备份，可按版本还原全部记录',async t=>{
  const {read,get,file,submit}=await fixture(t)
  const original=fs.readFileSync(file,'utf8')
  let {tag,data}=await read()
  for (let n=1;n<=33;n++) {
    const result=await submit({...data,customField:String(n)},tag)
    assert.equal(result.status,200)
    tag=result.headers.get('etag')
    if (n===1) {
      const [b]=await (await get('/api/backups')).json()
      assert.equal(b.size,Buffer.byteLength(original))
      assert.equal(await (await get('/api/backups/'+b.name)).text(),original)
    }
  }
  const list=await (await get('/api/backups')).json()
  assert.equal(list.length,30)
  const restore=async i=>(await get('/api/backups/'+list[i].name)).json()
  assert.equal((await restore(0)).customField,'32')
  assert.equal((await restore(29)).customField,'3')
  assert.equal((await submit(await restore(29),tag)).status,200)
  assert.equal((await read()).data.customField,'3')
  assert.equal((await get('/api/backups/missing.json')).status,404)
  assert.deepEqual(fs.readdirSync(path.dirname(file)).sort(),['backups-pro','data.json'])
})

test('损坏文件保持原状，缺失文件只允许显式初始化',async t=>{
  const {file,read,get,submit}=await fixture(t)
  const {tag,data}=await read()
  fs.writeFileSync(file,'broken')
  assert.equal((await get('/api/data')).status,400)
  assert.equal((await submit(data,tag)).status,400)
  assert.equal(fs.readFileSync(file,'utf8'),'broken')
  fs.unlinkSync(file)
  assert.equal((await get('/api/data')).status,404)
  assert.equal((await submit(data,tag)).status,409)
  assert.equal((await submit(data,'"missing"')).status,200)
  assert.deepEqual((await read()).data,data)
})

test('临时班干部只看在读姓名、当天考勤和开放作业，令牌必需',async t=>{
  const {mobile}=await fixture(t)
  const {link,view,auth}=await mobile()
  assert.equal((await fetch(link)).status,200)
  const api=link.origin+'/api/'
  assert.equal((await fetch(api+'data')).status,401)
  assert.equal((await fetch(api+'data',{headers:{Authorization:'Bearer invalid'}})).status,401)
  for(const key of ['backups','share','timetable','health']) assert.equal((await fetch(api+key,{headers:auth})).status,403)
  assert.doesNotMatch(JSON.stringify(view),/private/)
  assert.deepEqual(view.students.map(s=>s.id),['a','b'])
  assert.deepEqual(view.classInfo.excusedToday,['b'])
  assert.deepEqual(view.attendance,[{id:'present',date:day,studentId:'a',status:'出勤'}])
  assert.equal(view.homework.length,1)
  assert.deepEqual(view.homework[0].missingIds,['a'])
  assert.deepEqual(view.seatPlan.seats,['a','b','',''])
})

test('班干部更新限定字段，保留其它学生、教师修改和隐藏信息',async t=>{
  const {mobile,read,submit}=await fixture(t)
  const {view,save,tag}=await mobile()
  const old=await read()
  const changed={...old.data,customField:'updated'}
  assert.equal((await submit(changed,old.tag)).status,200)
  const added={...view.attendance[0],status:'迟到'}
  view.attendance[0]=added
  view.homework[0].missingIds=[]
  view.homework[0].lateIds=['a']
  const response=await save(view)
  assert.equal(response.status,200)
  assert.notEqual(response.headers.get('etag'),tag)
  assert.equal((await save(view)).status,409)
  const {data}=await read()
  assert.equal(data.customField,'updated')
  assert.deepEqual(data.students,old.data.students)
  assert.deepEqual(data.classInfo,old.data.classInfo)
  assert.deepEqual(data.homework[0],{...openTask,missingIds:['c'],lateIds:['a']})
  assert.deepEqual(data.homework[1],old.data.homework[1])
  assert.deepEqual(data.attendance.slice(0,2),old.data.attendance.slice(0,2))
  assert.deepEqual(data.attendance.at(-1),{...added,details:'private details'})
})

test('班干部不能修改其他日期、其他模块、名册、作业内容或未知学生',async t=>{
  const {mobile,read}=await fixture(t)
  const {view,save}=await mobile()
  for(const change of [
    o=>o.students.pop(), o=>o.seatPlan.seats.reverse(), o=>o.grades.push({}), o=>o.classInfo.teacher='改名',
    o=>o.homework[0].title='改题', o=>o.homework[0].missingIds.push('c'), o=>o.homework[0].done=true,
    o=>o.attendance[0].date=yesterday, o=>o.attendance[0].studentId='c', o=>o.attendance[0].extra='other',
    o=>o.attendance[0].status='其他', o=>o.attendance.push({...o.attendance[0],id:'dup'}),
  ]) {
    const next=structuredClone(view)
    change(next)
    assert.equal((await save(next)).status,403)
  }
  assert.deepEqual((await read()).data,sample())
})

test('重新开启、手动关闭和到期均会废止旧令牌；无网卡时保持关闭',async t=>{
  const {get,mobile,clock,setShare}=await fixture(t)
  const a=await mobile()
  const b=await mobile()
  assert.equal((await get('/api/data',a.auth)).status,401)
  assert.equal((await get('/api/data',b.auth)).status,200)
  assert.deepEqual(await (await setShare(false)).json(),{enabled:false,urls:[]})
  assert.equal((await get('/api/data',b.auth)).status,401)
  const c=await mobile()
  clock.n+=2*60*60*1000
  assert.equal((await get('/api/data',c.auth)).status,401)
  assert.deepEqual(await (await get('/api/share')).json(),{enabled:false,urls:[]})
  const isolated=await fixture(t,{addresses:()=>[]})
  assert.equal((await isolated.setShare(true)).status,503)
  assert.deepEqual(await (await isolated.get('/api/share')).json(),{enabled:false,urls:[]})
})

test('值日表和学籍字段随教师数据保存，班干部端不可见，错误日期和重复岗位人员无法写入',async t=>{
  const {read,submit,mobile}=await fixture(t)
  const {data,tag}=await read()
  data.students[0].schoolNo='SYNTHETIC-REGISTRY'
  const member=(id)=>({studentId:id,role:'图书角'})
  data.dutyGroups=[{id:'week',label:'示例',start:day,members:[member('a'),member('')],overrides:{[tomorrow]:[member('b')]}}]
  data.dormDuties=[{dorm:'示例宿舍',date:day,...member('a')}]
  assert.equal((await submit(data,tag)).status,200)
  const saved=await read()
  assert.deepEqual(saved.data,data)
  const {view}=await mobile()
  assert.deepEqual(view.dutyGroups,[])
  assert.equal(view.dormDuties,undefined)
  assert.equal(view.students[0].schoolNo,undefined)
  for(const patch of [{overrides:{[yesterday]:[]}}, {start:'2026-02-31'}, {members:[member('a'),member('a')]}]){
    const bad=structuredClone(data)
    Object.assign(bad.dutyGroups[0],patch)
    assert.equal((await submit(bad,saved.tag)).status,422)
  }
  assert.deepEqual((await read()).data,data)
})

test('不同班级、旧学期、备份和分享互相隔离，旧窗口不能写入',async t=>{
  const {url,get,read,submit,mobile}=await fixture(t)
  const old=await read()
  const phone=await mobile()
  const change=async(action,token)=>(await post(url+'/api/workspaces',action,{'If-Match':token??(await read()).tag}))
  assert.equal((await change({action:'class',name:'第二班',term:'春季'})).status,200)
  assert.equal((await get('/api/data',phone.auth)).status,401)
  assert.equal((await submit(old.data,old.tag)).status,409)
  const second=await read()
  assert.equal(second.data.students.length,0)
  assert.equal(second.data.classInfo.className,'第二班')
  assert.equal((await change({action:'switch',id:'original'})).status,200)
  assert.deepEqual((await read()).data,old.data)
  assert.equal((await change({action:'term',term:'下学期'})).status,200)
  const copy=await read()
  assert.deepEqual(copy.data.students,old.data.students)
  assert.deepEqual(copy.data.seatPlan,old.data.seatPlan)
  assert.deepEqual(copy.data.attendance,[])
  assert.deepEqual(copy.data.leaves,[])
  assert.deepEqual(await (await get('/api/backups')).json(),[])
  assert.equal((await change({action:'term',term:'下学期'})).status,409)
  assert.equal((await change({action:'switch',id:'original'})).status,200)
  assert.equal((await get('/api/data')).headers.get('x-read-only'),'1')
  assert.equal((await submit(old.data,(await read()).tag)).status,409)
  assert.equal((await change({action:'lock',archived:false})).status,200)
  assert.equal((await submit(old.data,old.tag)).status,409)
  assert.equal((await submit(old.data,(await read()).tag)).status,200)
  assert.equal((await change({action:'restore',name:'还原副本',term:'春季',data:old.data})).status,200)
  assert.deepEqual((await read()).data.leaves,old.data.leaves)
})
test('手机只代录，拒绝附带审批字段、重复时段和非在读学生，按时段执行签到保护',async t=>{
  const {get,read,mobile,submit,clock}=await fixture(t)
  const {link,auth,view,save}=await mobile()
  assert.deepEqual(view.classInfo.leaveBoard,[{studentId:'b',start:day,end:tomorrow,startSlot:'早读',endSlot:'归寝',status:'已批准'}])
  assert.equal((await get('/api/workspaces',auth)).status,403)
  const apply=v=>post(link.origin+'/api/mobile-leaves',v,auth)
  const body={studentId:'a',start:day,end:day,startSlot:'下午',endSlot:'下午'}
  const fake=structuredClone(view);fake.attendance[0].status='病假'
  assert.equal((await save(fake)).status,403)
  for(const payload of [{...body,reason:'不应存入'},{...body,status:'已批准'},{...body,studentId:'c'},{...body,start:yesterday},{...body,endSlot:'早读'}]){
    assert.ok([400,422].includes((await apply(payload)).status))
  }
  assert.equal((await apply(body)).status,200)
  assert.equal((await apply(body)).status,409)
  assert.equal((await apply({...body,studentId:'b'})).status,409)
  const pending=await read()
  const first=pending.data.leaves[0]
  assert.equal(first.source,'班干部');assert.equal(first.status,'待审批')
  const phone=async()=>await(await get('/api/data',auth)).json()
  assert.equal((await phone()).classInfo.leaveBoard[0].status,'待审批')
  first.status='已批准';first.reason='private';first.type='病假'
  assert.equal((await submit(pending.data,pending.tag)).status,200)
  assert.deepEqual((await phone()).classInfo.excusedToday,['b'])
  clock.n+=60*60*1000
  const next=await mobile()
  clock.n+=75*60*1000
  const view2=await(await get('/api/data',next.auth)).json()
  assert.deepEqual(view2.classInfo.excusedToday,['a','b'])
  assert.doesNotMatch(JSON.stringify(view2),/private|病假/)
  const a=await read()
  a.data.leaves[0].returnedAt=day+'T12:10'
  assert.equal((await submit(a.data,a.tag)).status,200)
  const end=await(await get('/api/data',next.auth)).json()
  assert.deepEqual(end.classInfo.excusedToday,['b'])
  assert.equal(end.classInfo.leaveBoard[0].status,'已销假')
})
test('配对码独立发送，一次邀请仅能配对一次',async t=>{
 const {setShare}=await fixture(t)
 const share=await(await setShare(true)).json(), link=new URL(share.urls[0])
 const invite=new URLSearchParams(link.hash.slice(1)).get('invite')
 const pair=pin=>post(link.origin+'/api/pair',{invite,pin})
 assert.equal(link.searchParams.has('token'),false)
 assert.equal((await pair('000000')).status,401)
 assert.equal((await pair(share.pin)).status,200)
 assert.equal((await pair(share.pin)).status,401)
})

test('连续输错五次锁定，重发邀请恢复配对，旧链接失效',async t=>{
 const {setShare,get,mobile}=await fixture(t)
 const share=await(await setShare(true)).json(), link=new URL(share.urls[0])
 const invite=new URLSearchParams(link.hash.slice(1)).get('invite')
 const pair=pin=>post(link.origin+'/api/pair',{invite,pin})
 for(let i=0;i<5;i++)assert.equal((await pair('000000')).status,401)
 const locked=await (await get('/api/share')).json()
 assert.equal(locked.locked,true)
 assert.equal(locked.paired,false)
 assert.equal(locked.pin,undefined)
 assert.equal((await pair(share.pin)).status,401)
 assert.ok((await mobile()).auth)
})
test('备份恢复前检查草稿、关怀、请假和复查的结构，无效内容不能写入',async t=>{
 const {read,submit,url}=await fixture(t)
 const {data,tag}=await read()
 const value={year:2026,term:'一',teacher:'',classroom:'测试班',rows:[['样例']]}
 const draft={form:'generic-25',title:'一份记录',time:day+'T09:00',value}
 const ok={...data,docDrafts:{a:draft},care:{enabled:true,days:30,pauses:{a:tomorrow}}}
 assert.equal((await post(url+'/api/validate',ok)).status,200)
 for(const bad of [{docDrafts:{a:{...draft,value:{...value,rows:[[3]]}}}},{docDrafts:{a:{...draft,previous:{}}}},
  {care:{enabled:true,days:0,pauses:{}}},{leaves:[{...data.leaves[0],returnedAt:yesterday+'T10:30'}]},
  {dormChecks:[{id:'d',score:90,dorm:'A',date:day,issue:'纸屑',dueDate:'2026-02-30'}]}]){
  assert.equal((await post(url+'/api/validate',{...data,...bad})).status,422)
  assert.equal((await submit({...data,...bad},tag)).status,422)
 }
 assert.equal((await read()).tag,tag)
})

test('默认仅请假，不能读取或提交考勤、座次和作业，切换权限需新配对',async t=>{
 const {url,get,mobile}=await fixture(t)
 const share=await (await post(url+'/api/share',{enabled:true})).json()
 assert.equal(share.scope,'leave')
 const link=new URL(share.urls[0])
 const invite=new URLSearchParams(link.hash.slice(1)).get('invite')
 const {token}=await (await post(link.origin+'/api/pair',{invite,pin:share.pin})).json()
 const auth={Authorization:'Bearer '+token}
 const r=await fetch(link.origin+'/api/data',{headers:auth}),view=await r.json()
 assert.equal(view.classInfo.leaveOnly,true)
 assert.equal(view.classInfo.leaveBoard.length,1)
 assert.equal(view.seatPlan,null)
 assert.deepEqual(view.attendance,[])
 assert.deepEqual(view.homework,[])
 assert.doesNotMatch(JSON.stringify(view),/private|病假|事假/)
 assert.equal((await post(link.origin+'/api/data',view,{...auth,'If-Match':r.headers.get('etag')})).status,403)
 const leave={studentId:'a',start:day,end:day,startSlot:'下午',endSlot:'下午'}
 assert.equal((await post(link.origin+'/api/mobile-leaves',leave,auth)).status,200)
 const next=await mobile()
 assert.equal(next.view.homework.length,1)
 assert.equal((await get('/api/data',auth)).status,401)
})

test('同一班级可从空名册开新学期，座位和值日不携带学生编号',async t=>{
 const {url,read}=await fixture(t)
 const {tag}=await read()
 const r=await post(url+'/api/workspaces',{action:'term',term:'新一期',retain:{roster:false,seats:true,duty:true,timetable:false}},{'If-Match':tag})
 assert.equal(r.status,200)
 const next=await read()
 assert.deepEqual(next.data.students,[])
 assert.equal(next.data.seatPlan,null)
 assert.deepEqual(next.data.dutyGroups,[])
 assert.deepEqual(next.data.classInfo.timetable,{})
})
