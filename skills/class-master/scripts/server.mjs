import {openSpaces} from './workspaces.mjs'
import {appendRequest,clockStamp,excusedAt,leaveBoard,validateExtra} from './leave-service.mjs'
// Node 22+. Only the compiled client is served. The roster and backups stay outside dist.
import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import { createHash, randomInt, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { isDeepStrictEqual } from 'node:util'

const here = path.dirname(fileURLToPath(import.meta.url))
const MAX_BYTES = 16 * 1024 * 1024
const MAX_BACKUPS = 30
const SHARE_MS = 2 * 60 * 60 * 1000
const backupName = /^snapshot-\d{13}-[a-f0-9-]{36}\.json$/
const attendanceStates = ['出勤', '迟到', '早退', '病假', '事假', '旷课']
const isObject = v => !!v && typeof v === 'object' && !Array.isArray(v)
const isId = v => typeof v === 'string' && v.length > 0 && v.length <= 256
const isText = v => typeof v === 'string'
const strings = (row, keys) => keys.every(k => isText(row[k]))
const isList = (v, test) => Array.isArray(v) && v.every(test)
const unique = items => new Set(items).size === items.length
const etag = raw => '"' + createHash('sha256').update(raw).digest('hex') + '"'
const dateKey = now => {
  const d = new Date(now)
  return [d.getFullYear(), String(d.getMonth()+1).padStart(2,'0'), String(d.getDate()).padStart(2,'0')].join('-')
}

class ApiError extends Error {
  constructor(status, message) { super(message); this.status = status }
}
function check(ok, code = 422, reason = '数据格式有误，未写入。') {
  if (!ok) throw new ApiError(code, reason)
}
function parse(raw) {
  try { return JSON.parse(new TextDecoder('utf-8', { fatal:true }).decode(raw)) }
  catch { throw new ApiError(400, '无法读取 JSON，请检查文件是否完整。') }
}

// Validate fields consumed by the UI. Older snapshots may omit entire newer sections.
const validDay = v => isText(v) && /^\d{4}-\d\d-\d\d$/.test(v) && Number.isFinite(Date.parse(v)) && new Date(v).toISOString().slice(0,10) === v
const dutyList = rows => isList(rows, m => isObject(m) && strings(m,['studentId','role']))
  && unique(rows.map(m=>m.studentId).filter(Boolean))
function validWeek(r) {
  if (!isText(r.label) || !dutyList(r.members)) return false
  if (r.start !== undefined && !validDay(r.start)) return false
  if (r.overrides === undefined) return true
  return isObject(r.overrides) && Object.entries(r.overrides).every(([day,list])=>validDay(day) && r.start &&
    day>=r.start && Date.parse(day)-Date.parse(r.start)<7*86400000 && dutyList(list))
}
const collections = {
  students: r => isText(r.name) && ['gender','status','studentNo','schoolNo','phone','parentPhone','parentName','dorm','hometown','role','enrollDate','sourceClass','major','admissionYear','admissionSeason','level','duration','priorEducation','graduationSchool','birthDate','ethnicity','interests'].every(k => r[k] === undefined || isText(r[k])),
  attendance: r => isId(r.studentId) && isText(r.date) && attendanceStates.includes(r.status),
  leaves: r => isId(r.studentId) && strings(r, ['type','start','end','status','reason']),
  conduct: r => isId(r.studentId) && strings(r, ['date','kind','category','reason']) && Number.isFinite(r.points),
  grades: r => isId(r.studentId) && strings(r, ['subject','exam']) && Number.isFinite(r.score),
  dormChecks: r => strings(r, ['dorm','date','issue']) && Number.isFinite(r.score),
  contacts: r => isId(r.studentId) && strings(r, ['date','method','content','followUp']),
  talks: r => isId(r.studentId) && strings(r, ['date','topic','mood','content','followUp']),
  todos: r => strings(r, ['title','date','priority']) && typeof r.done === 'boolean',
  keyDates: r => strings(r, ['title','date','category','note']),
  safetyChecks: r => strings(r, ['date','area','result','issue','deadline']) && typeof r.rectified === 'boolean',
  homework: r => strings(r, ['title','subject','deadline','createdAt']) && typeof r.done === 'boolean'
    && isList(r.missingIds, isId) && isList(r.lateIds, isId),
  dutyGroups: validWeek,
  comments: r => isId(r.studentId) && strings(r, ['term','content']),
}

function validate(data, legacy = false) {
  check(isObject(data))
  for (const [key, test] of Object.entries(collections)) {
    const rows = data[key]
    if (legacy && key !== 'students' && rows === undefined) continue
    check(isList(rows, r => isObject(r) && isId(r.id) && test(r)) && unique(rows.map(r => r.id)), 422, '数据项目不完整或编号重复：' + key)
  }
  if (data.dormDuties !== undefined) {
    const rows=data.dormDuties
    check(isList(rows, r=>isObject(r) && strings(r,['dorm','role','studentId']) && validDay(r.date)) &&
      unique(rows.map(r=>JSON.stringify([r.dorm,r.date]))),422,'宿舍值日日期重复或格式错误。')
  }
  const weeks=(data.dutyGroups??[]).filter(g=>g.start).map(g=>Date.parse(g.start)).sort((a,b)=>a-b)
  check(weeks.every((d,i)=>i===0||d-weeks[i-1]>=7*86400000),422,'值日周次有重叠。')
  const p = data.seatPlan
  if (p !== null && !(legacy && p === undefined)) {
    check(isObject(p) && [p.rows, p.cols].every(v => Number.isInteger(v) && v > 0 && v <= 200)
      && isList(p.seats, isText) && p.seats.length === p.rows * p.cols, 422, '座位表格式不完整。')
  }
  const c = data.classInfo
  if (!legacy || c !== undefined) {
    check(isObject(c) && isText(c.className) && (c.teacher === undefined || isText(c.teacher)), 422, '班级信息格式不正确。')
    if (c.timetable !== undefined) {
      check(isObject(c.timetable) && Object.entries(c.timetable).every(([k, slots]) =>
        /^[0-7]$/.test(k) && isList(slots, s => isObject(s) && strings(s,['period','course','teacher']))), 422, '请检查课表格式。')
    }
  }
  validateExtra(data,{validDay,check,isObject,isText})
  return data
}

// Construct a new object, never a censored copy. Fields added by future versions are private by default.
function mobileView(data, day, stamp, leaveOnly=false) {
  const students = data.students.filter(s => s.status === '在读').map(({id,name}) => ({id,name,status:'在读'}))
  const ids = new Set(students.map(s => s.id))
  const active = id => ids.has(id)
  if(leaveOnly) return {
    students,attendance:[],leaves:[],conduct:[],grades:[],dormChecks:[],contacts:[],talks:[],todos:[],keyDates:[],safetyChecks:[],
    homework:[],seatPlan:null,dutyGroups:[],comments:[],
    classInfo:{className:data.classInfo?.className??'',teacher:'',leaveOnly:true,leaveBoard:leaveBoard(data.leaves??[],active,day)}
  }
  const p = data.seatPlan
  const excused = (data.leaves ?? []).filter(r => active(r.studentId) && excusedAt(r,stamp))
  return {
    students,
    attendance: (data.attendance ?? []).filter(r => active(r.studentId) && r.date === day)
      .map(({id,studentId,date,status}) => ({id,studentId,date,status:status==='病假'?'事假':status})),
    leaves: [], conduct: [], grades: [], dormChecks: [], contacts: [], talks: [], todos: [], keyDates: [], safetyChecks: [],
    homework: (data.homework ?? []).filter(r => !r.done).map(r => ({
      id:r.id, title:r.title, subject:r.subject, deadline:r.deadline, createdAt:r.createdAt,
      missingIds:r.missingIds.filter(active), lateIds:r.lateIds.filter(active), note:'', done:false,
    })),
    seatPlan: p ? {rows:p.rows, cols:p.cols, seats:p.seats.map(s => active(s) ? s : ''), note:'', createdAt:''} : null,
    dutyGroups: [], comments: [],
    classInfo: {className:data.classInfo?.className ?? '', teacher:'', leaveBoard:leaveBoard(data.leaves??[],active,day), excusedToday:[...new Set(excused.map(r => r.studentId))]},
  }
}

function applyMobile(data, before, incoming, day) {
  const allowed = ok => check(ok, 403, '分享模式仅可修改今日考勤和未结作业的收交状态。')
  const ids = new Set(before.students.map(s => s.id))
  const { attendance, homework, ...fixed } = incoming
  const editable = new Map()
  allowed(isDeepStrictEqual({ ...fixed, attendance:before.attendance, homework:before.homework }, before))
  allowed(isList(attendance, r => isObject(r) && Object.keys(r).length === 4 && isId(r.id) &&
    ids.has(r.studentId) && attendanceStates.includes(r.status) && r.date === day))
  allowed(unique(attendance.map(r => r.studentId)))
  allowed(Array.isArray(homework) && homework.length === before.homework.length)
  for (const [i, orig] of before.homework.entries()) {
    const row = homework[i]
    allowed(isObject(row) && isDeepStrictEqual({...row,missingIds:orig.missingIds,lateIds:orig.lateIds},orig))
    const {missingIds,lateIds} = row
    allowed(isList(missingIds, id => ids.has(id)) && isList(lateIds, id => ids.has(id)) && unique([...missingIds,...lateIds]))
    if (!isDeepStrictEqual(row,orig)) editable.set(row.id, {missingIds,lateIds})
  }
  const originalRecords = new Map(before.attendance.map(r=>[r.studentId,r]))
  const modifiedRecords = new Map(attendance.map(r=>[r.studentId,r]))
  for(const sid of ids){
    if(isDeepStrictEqual(originalRecords.get(sid),modifiedRecords.get(sid)))continue
    allowed(!before.classInfo.excusedToday.includes(sid))
    allowed(!['事假','病假'].includes(originalRecords.get(sid)?.status)&&!['事假','病假'].includes(modifiedRecords.get(sid)?.status))
  }
  const next = { ...data }
  if (!isDeepStrictEqual(attendance,before.attendance)) {
    const other = (data.attendance ?? []).filter(r => r.date !== day || !ids.has(r.studentId))
    // Keep any private metadata on today's existing rows, even when the UI regenerates IDs.
    const previous = new Map((data.attendance ?? []).filter(r => r.date === day).map(r => [r.studentId,r]))
    next.attendance = [...other, ...attendance.map(r => isDeepStrictEqual(originalRecords.get(r.studentId),r) ? previous.get(r.studentId) : ({ ...previous.get(r.studentId), ...r }))]
  }
  if (editable.size) {
    next.homework = data.homework.map(r => {
      const update = editable.get(r.id)
      if (!update) return r
      const keep = id => !ids.has(id)
      return {...r, missingIds:[...r.missingIds.filter(keep), ...update.missingIds], lateIds:[...r.lateIds.filter(keep), ...update.lateIds]}
    })
  }
  return next
}

function dataStore(root,id,clock,revision) {
  const stampTag=value=>etag(Buffer.concat([Buffer.from(id+':'+revision()+':'),Buffer.from(value)]))
  const file = path.join(root, 'data.json')
  const folder = path.join(root, 'backups-pro')
  const conflict = () => { throw new ApiError(409, '本地文件已更新，请重新载入后核对。') }
  let stamp = 0
  function read(target = file) {
    try {
      const info = fs.lstatSync(target)
      check(info.isFile() && info.size <= MAX_BYTES, 422, '文件过大或文件类型异常，请检查数据文件。')
      return fs.readFileSync(target)
    } catch (error) {
      if (error.code === 'ENOENT') return null
      throw error
    }
  }
  function snapshot(mobile,day) {
    const raw = read()
    if (!raw) return null
    const data = validate(parse(raw), true)
    const view = mobile ? mobileView(data,day,clockStamp(clock()),mobile==='leave') : data
    const body = mobile ? Buffer.from(JSON.stringify(view)) : raw
    return { raw, data, view, body, tag:stampTag(body) }
  }
  function backups() {
    if (!fs.existsSync(folder)) return []
    check(fs.lstatSync(folder).isDirectory(), 500, '备份目录异常。')
    return fs.readdirSync(folder, {withFileTypes:true})
      .filter(f => f.isFile() && backupName.test(f.name))
      .map(({name}) => ({name, size:fs.statSync(path.join(folder,name)).size, time:new Date(Number(name.split('-')[1])).toISOString()}))
      .sort((a,b) => b.name.localeCompare(a.name))
  }
  function restore(name) {
    check(backupName.test(name) && backups().some(b => b.name === name),404,'找不到这份备份。')
    const body = read(path.join(folder,name))
    check(body,404,'找不到这份备份。')
    validate(parse(body),true)
    return body
  }
  function replace(raw, body) {
    fs.mkdirSync(root,{recursive:true})
    const temp = path.join(root, '.' + randomUUID() + '.tmp')
    // Serialize the compare, snapshot and swap in one event-loop turn. No in-place truncation.
    const opts = {flag:'wx',mode:0o600,flush:true}
    try {
      fs.writeFileSync(temp,body,opts)
      if (raw) {
        fs.mkdirSync(folder,{recursive:true})
        check(fs.lstatSync(folder).isDirectory(),500,'无法建立本机备份，未覆盖原文件。')
        stamp = Math.max(stamp+1, Date.now())
        const name = 'snapshot-' + stamp + '-' + randomUUID() + '.json'
        const stage = path.join(folder,'.' + name + '.tmp')
        try {
          fs.writeFileSync(stage,raw,opts)
          fs.renameSync(stage,path.join(folder,name))
        } finally { fs.rmSync(stage,{force:true}) }
      }
      const current = read()
      if (raw ? !current?.equals(raw) : current !== null) conflict()
      fs.renameSync(temp,file)
    } finally { fs.rmSync(temp,{force:true}) }
    // A locked old backup must not turn an already committed save into an error.
    try {
      for (const b of backups().slice(MAX_BACKUPS)) fs.unlinkSync(path.join(folder,b.name))
    } catch { console.warn('本次未能清理过期备份，下次保存将自动重试。') }
  }
  function save(incoming, expected, mobile, day) {
    check(expected,428,'缺少数据版本，请重新载入。')
    const old = snapshot(mobile,day)
    if ((!old && mobile) || expected !== (old?.tag ?? '"missing"')) conflict()
    check(isObject(incoming))
    const next = mobile ? applyMobile(old.data,old.view,incoming,day) : incoming
    validate(next,mobile)
    if (old && isDeepStrictEqual(old.data,next)) return old.tag
    const body = Buffer.from(JSON.stringify(next))
    check(body.length <= MAX_BYTES,413,'文件超出大小限制。')
    replace(old?.raw,body)
    return stampTag(mobile ? JSON.stringify(mobileView(next,day,clockStamp(clock()))) : body)
  }
  return {snapshot, save, backups, restore}
}

const mime = {
  '.html':'text/html; charset=utf-8', '.css':'text/css; charset=utf-8', '.js':'text/javascript; charset=utf-8',
  '.svg':'image/svg+xml', '.png':'image/png', '.ico':'image/x-icon', '.webp':'image/webp', '.jpg':'image/jpeg',
  '.jpeg':'image/jpeg', '.woff2':'font/woff2', '.woff':'font/woff', '.txt':'text/plain; charset=utf-8',
}
function send(res, body, status = 200, type = 'application/json; charset=utf-8') {
  if (!Buffer.isBuffer(body)) body = Buffer.from(JSON.stringify(body))
  res.writeHead(status, {'Content-Type':type, 'Content-Length':body.length})
  res.end(body)
}
function serveClient(res, dist, requestPath) {
  const name = requestPath.slice(1)
  const type = path.extname(name)
  // Bare router URLs map to index.html, never to a sibling file or an arbitrary filesystem path.
  const asset = type ? name : 'index.html'
  const allowed = /^(?:assets\/)?[a-zA-Z0-9_-][a-zA-Z0-9_.-]*$/
  const contentType = mime[path.extname(asset)]
  check(allowed.test(asset) && contentType,404,'无此资源。')
  const target = path.join(dist,asset)
  check(fs.existsSync(target),404,'未找到应用文件，请检查安装目录。')
  const real = fs.realpathSync(target)
  check(real.startsWith(fs.realpathSync(dist)+path.sep) && fs.statSync(real).isFile(),404,'无此资源。')
  if (asset.startsWith('assets/')) res.setHeader('Cache-Control','private, max-age=31536000, immutable')
  send(res,fs.readFileSync(real),200,contentType)
}
async function getJson(req, limit = MAX_BYTES) {
  check(/^application\/json(?:\s*;|$)/i.test(req.headers['content-type'] ?? ''),415,'仅支持 JSON 请求。')
  check(!req.headers['content-encoding'],415,'请使用普通 JSON 请求。')
  check(Number(req.headers['content-length'] ?? 0) <= limit,413,'请求内容过大。')
  let size = 0
  const parts = []
  for await (const chunk of req.iterator({destroyOnReturn:false})) {
    size += chunk.length
    check(size <= limit,413,'请求内容过大。')
    parts.push(chunk)
  }
  return parse(Buffer.concat(parts))
}
function privateAddresses(includeVpn=false) {
  const addresses = Object.values(os.networkInterfaces()).flat().filter(n =>
    n && !n.internal && n.family === 'IPv4' && (includeVpn&&/^100\.(?:6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./.test(n.address) || /^(?:10\.|172\.(?:1[6-9]|2\d|3[01])\.|192\.168\.)/.test(n.address))
  ).map(n => n.address)
  return [...new Set(addresses)]
}

function bind(host,port,handler) {
  const server = http.createServer({requestTimeout:30000, headersTimeout:12000, keepAliveTimeout:5000},handler)
  server.maxConnections = 80
  return new Promise((resolve,reject) => {
    server.once('error',reject)
    server.listen({host,port,exclusive:true}, () => {
      server.removeListener('error',reject)
      server.on('error',() => console.warn('本机网络连接中断，请重新启动服务。'))
      resolve(server)
    })
  })
}
function stop(server) {
  if (!server.listening) return
  server.close()
  server.closeAllConnections()
}
function authenticate(req, session, now) {
  check(session && session.paired && session.expires > now,401,'分享已结束，请重新扫码。')
  const supplied = Buffer.from(req.headers.authorization ?? '')
  const required = Buffer.from('Bearer ' + session.token)
  check(supplied.length === required.length && timingSafeEqual(supplied,required),401,'请使用班主任提供的有效分享链接。')
}

export async function start({
  port = 4526,
  dataDir = path.join(os.homedir(),'.class-master','data'),
  distDir = path.join(here,'../assets/web'),
  scheduleFile = null,
  demo = false, addresses = privateAddresses, now = Date.now,
} = {}) {
  const spaces = openSpaces(path.resolve(dataDir),{dataStore:(dir,id)=>dataStore(dir,id,now,()=>spaces.revision()),check,validate,limit:MAX_BYTES,now})
  let share = null, changing = false, closing = false
  const listeners = []
  const disable = () => {
    if (!share) return
    clearTimeout(share.timer)
    share.servers.forEach(stop)
    share = null
  }
  function shareState() {
    if (share && now() >= share.expires) disable()
    if (!share) return {enabled:false,urls:[]}
    return { enabled:true,scope:share.scope,paired:share.paired,locked:!!share.locked,pin:share.paired||share.locked?undefined:share.pin, expiresAt:new Date(share.expires).toISOString(), urls:share.servers.map(s => {
      const {address,port} = s.address()
      return 'http://' + address + ':' + port + '/?mode=cadre#invite=' + share.invite
    }) }
  }
  async function changeShare(enabled,address,scope='leave') {
    check(!enabled||scope==='leave'||scope==='duty',400,'请选择允许的分享范围。')
    check(!changing,409,'正在调整分享设置，请稍后再试。')
    disable()
    if (!enabled) return shareState()
    changing = true
    try {
      spaces.writable()
      const ips = address?addresses(true).filter(ip=>ip===address):addresses().slice(0,1)
      check(ips.length,503,'未找到可用的局域网地址，请确认电脑已连接校园网络或 Wi-Fi。')
      // Teacher and phone requests never use the same listener. Bind only to private NICs.
      const results = await Promise.allSettled(ips.map(ip => bind(ip,0,handler(true))))
      const servers = results.filter(r => r.status === 'fulfilled').map(r => r.value)
      if (closing) servers.forEach(stop)
      check(!closing && servers.length,503,'无法开启班干部分享，请检查网络设置。')
      share = {servers,scope,invite:randomBytes(24).toString('base64url'),paired:false,pin:String(randomInt(100000,1000000)),failures:0, token:randomBytes(32).toString('base64url'), expires:now()+SHARE_MS,
        timer:setTimeout(disable,SHARE_MS).unref()}
      return shareState()
    } finally { changing = false }
  }
  async function dispatch(req,res,phone) {
    const {headers,method,socket} = req
    const host = headers.host?.toLowerCase()
    const originHost = phone ? [socket.localAddress] : ['localhost','127.0.0.1','[::1]']
    check(originHost.some(h => host === h + ':' + socket.localPort || (socket.localPort === 80 && host === h)),403,'无效地址。')
    check(!headers.origin || headers.origin === 'http://' + host,403,'不接受跨站请求。')
    check(req.url.startsWith('/') && !req.url.startsWith('//') && !req.url.includes('\\'),400,'请求路径无效。')
    const pathname = req.url.split('?')[0]
    const get = method === 'GET' || method === 'HEAD'
    check(get || method === 'POST',405,'不支持此请求方式。')
    if (!pathname.startsWith('/api/')) {
      check(get,405,'不支持此请求方式。')
      return serveClient(res,distDir,pathname)
    }
    check(!headers['sec-fetch-site'] || ['same-origin','none'].includes(headers['sec-fetch-site']),403,'请从工作台本身打开页面。')
    // A mobile browser cannot turn itself into a teacher by removing a URL parameter.
    const mobile = phone || headers.authorization !== undefined
    const store=spaces.store()
    const stamp=spaces.revision()
    function stillHere(){
      spaces.checkDisk()
      check(stamp===spaces.revision(),409,'班级已切换，请刷新。')
    }
    if(pathname==='/api/pair'&&phone){
      const body=await getJson(req,1024)
      check(method==='POST'&&share&&share.expires>now()&&!share.paired&&!share.locked,401,'链接已配对或已失效，请联系班主任。')
      check(body?.invite===share.invite,401,'请使用老师新发的完整链接。')
      if(body.pin!==share.pin){
        if(++share.failures>=5){share.locked=true;share.pin=undefined}
        throw new ApiError(401,share.locked?'失败次数过多，请让老师关闭并重新开启。':'配对码错误，请向老师核对。')
      }
      share.paired=true
      share.pin=undefined
      return send(res,{token:share.token})
    }
    if (mobile) {
      authenticate(req,share,now())
      check(pathname === '/api/data'||pathname==='/api/mobile-leaves',403,'分享模式无权访问此项。')
    }
    if(pathname==='/api/mobile-leaves'){
      check(mobile&&method==='POST',403,'仅限已配对的班干部代录。')
      const body=await getJson(req,2048)
      stillHere();spaces.writable();authenticate(req,share,now())
      const snap=store.snapshot(false)
      check(snap,404,'请联系班主任核对数据。')
      const day=dateKey(now())
      const next=appendRequest(snap.data,body,day,check,validDay,isObject)
      store.save(next,snap.tag,false,day)
      return send(res,{ok:true})
    }
    if(pathname==='/api/networks'){
      check(get,405,'仅允许查询。')
      return send(res,addresses(true).map(address=>({address,vpn:!addresses(false).includes(address)})))
    }
    if(pathname==='/api/workspaces'){
      if(get)return send(res,spaces.describe())
      const body=await getJson(req,MAX_BYTES+8192)
      stillHere();check(!changing,409,'请等待分享状态更新。')
      const result=spaces.change(body,headers['if-match'])
      disable()
      return send(res,result)
    }
    if(pathname.startsWith('/api/period/')){
      check(get,405,'仅允许读取。')
      const period=spaces.store(pathname.slice('/api/period/'.length)).snapshot(false)
      check(period,404,'未找到该学期。')
      return send(res,period.data)
    }
    if (pathname === '/api/data') {
      if(!mobile){
        res.setHeader('X-Period',spaces.info().id)
        res.setHeader('X-Term',encodeURIComponent(spaces.info().term))
        res.setHeader('X-Read-Only',spaces.info().archived?'1':'0')
        res.setHeader('X-Revision',stamp)
      }
      if (demo) res.setHeader('X-Class-Demo','1')
      if (get) {
        const snapshot = store.snapshot(mobile&&share.scope==='leave'?'leave':mobile,dateKey(now()))
        if (!snapshot) {
          res.setHeader('ETag','"missing"')
          throw new ApiError(404,'未找到本机数据文件，请检查数据目录。')
        }
        res.setHeader('ETag',snapshot.tag)
        if (headers['if-none-match'] === snapshot.tag) {res.writeHead(304); res.end(); return}
        return send(res,snapshot.body)
      }
      if(mobile)check(share.scope==='duty',403,'仅请假模式不能修改点名和作业。')
      const incoming = await getJson(req)
      stillHere();spaces.writable()
      if (mobile) authenticate(req,share,now())
      const tag = store.save(incoming,headers['if-match'],mobile,dateKey(now()))
      res.setHeader('ETag',tag)
      return send(res,{ok:true})
    }
    if (pathname === '/api/validate') {
      check(method==='POST',405,'请提交一份备份。')
      validate(await getJson(req))
      return send(res,{ok:true})
    }
    if (pathname === '/api/share') {
      if (get) return send(res,shareState())
      const body = await getJson(req,1024)
      check(isObject(body) && typeof body.enabled === 'boolean',400,'请指定分享状态。')
      stillHere()
      if(body.enabled)check(body.workspace===undefined||body.workspace===spaces.info().id,409,'请先刷新当前班级。')
      return send(res,await changeShare(body.enabled,body.address,body.scope))
    }
    check(get,405,'不支持此请求方式。')
    if (pathname === '/api/health') return send(res,{app:'class-master-skill',version:'2.1',demo})
    if (pathname === '/api/timetable') {
      return send(res,spaces.info().id==='original' && scheduleFile && fs.existsSync(scheduleFile) ? parse(fs.readFileSync(scheduleFile)) : {})
    }
    if (pathname === '/api/backups') return send(res,store.backups())
    if (pathname.startsWith('/api/backups/')) return send(res,store.restore(pathname.slice('/api/backups/'.length)))
    throw new ApiError(404,'无此接口。')
  }
  function handler(phone) {
    return (req,res) => {
      res.setHeader('Cache-Control','no-store')
      res.setHeader('X-Content-Type-Options','nosniff')
      res.setHeader('Referrer-Policy','no-referrer')
      res.setHeader('Cross-Origin-Resource-Policy','same-origin')
      res.setHeader('Content-Security-Policy',"default-src 'self'; base-uri 'none'; frame-ancestors 'none'; object-src 'none'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; form-action 'self'")
      dispatch(req,res,phone).catch(error => {
        req.resume()
        if (res.headersSent || res.destroyed) return
        const known = error instanceof ApiError
        send(res,{error:known ? error.message : '本机服务暂时不可用，请检查文件权限和剩余空间。'},known ? error.status : 500)
      })
    }
  }
  const local = await bind('127.0.0.1',port,handler(false))
  listeners.push(local)
  const actualPort = local.address().port
  try { listeners.push(await bind('::1',actualPort,handler(false))) }
  catch (e) {
    if (!['EADDRNOTAVAIL','EAFNOSUPPORT','EPROTONOSUPPORT'].includes(e.code)) {
      stop(local)
      throw e
    }
  }
  return {port:actualPort, close() {closing=true; disable(); listeners.forEach(stop)}}
}

