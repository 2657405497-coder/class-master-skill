import type { Student } from './data'

export type RegistrySheet = { name: string; rows: string[][]; formulas: boolean }

// Preserve the column order of the full-time enrollment form. No student data,
// validation lists or other worksheets are copied into the downloadable sample.
export const schoolHeaders: string[] = [
  '*姓名','*证件类型','*证件号码','*出生日期','*性别','*民族','*政治面貌','*联系电话',
  '*招生年份','*招生季度','*所学专业','*班级','*培养层次','学号','入学前技能水平','*学制',
  '*以前学历','毕业学校','*户口所在地-省','*户口所在地-市','*户口所在地-县','*户口性质',
  '*是否家庭困难','家庭困难类型','*资助申请类型','*家庭联系人姓名','*邮编','*家庭地址',
  '*家庭联系人电话','*家庭年总收入（元）','*家庭人均收入（元）','*家庭经济来源','银行卡号','社保卡号',
  '兴趣爱好','父亲姓名','父亲身份证号','母亲姓名','母亲身份证号','其他监护人姓名',
  '其他监护人身份证号','获奖情况','备注2','备注3',
]

const aliases = {
  name:['姓名','学生姓名','学生名字','姓名(学生)','姓名(中文)','学生','名字','姓名拼写','name','studentname'],
  gender:['性别','学生性别','性别名称','gender','sex'],
  studentNo:['学号','学生学号','校内学号','班内学号','学校学号','学生编号','学生代码','校内编号','班级学号','studentno','studentid'],
  schoolNo:['学籍号','学籍号码','学生学籍号','学籍编号','全国学籍号','国家学籍号','学生学籍号码','全国学籍编号','全国学生学籍号','电子学籍号','学籍辅号'],
  className:['班级','来源班级','所在班级','班级名称','班级名','学生班级','行政班','行政班级','班别','现班级','班号','班级编号','班级代码','班级全称','class','classname'],
  phone:['学生电话','学生手机','学生手机号','学生手机号码','学生联系电话','学生联系方式','本人手机','本人电话','本人联系电话','本人手机号','联系电话','电话','手机号码','手机号','联系方式','手机'],
  parentName:['家长姓名','监护人姓名','第一监护人姓名','监护人一姓名','监护人1姓名','监护人姓名1','监护人姓名(1)','监护人(一)姓名','监护人(1)姓名','家长1姓名','家长','监护人','父亲姓名','母亲姓名','家庭联系人姓名','家庭联系人'],
  parentPhone:['家长电话','家长联系电话','家长联系方式','家长手机','家长手机号','监护人电话','监护人联系电话','监护人手机号','监护人手机','监护人联系方式','第一监护人联系电话','第一监护人电话','监护人一联系电话','监护人一电话','监护人1联系电话','监护人1电话','监护人电话1','监护人电话(1)','监护人(一)联系电话','监护人(1)联系电话','家长1电话','父亲电话','父亲联系电话','母亲电话','母亲联系电话','家庭联系人电话','家庭联系人联系电话','家庭联系人手机'],
  dorm:['宿舍','宿舍号','宿舍名称','宿舍编号','寝室','寝室号','寝室编号','宿舍房号','住宿信息'],
  hometown:['籍贯','学生籍贯','籍贯所在地','籍贯名称'],
  status:['状态','学籍状态','学生状态','在校状态','学籍状态名称','就读状态','在读状态'],
  role:['职务','班级职务','担任职务','学生职务','班内职务','班干部职务'],
  enrollDate:['入学日期','入学时间','入校日期','入校时间','报到日期','报到时间','注册日期'],
  major:['所学专业','专业名称','就读专业','专业'],
  admissionYear:['招生年份','招生年度','入学年份','入学年度'],
  admissionSeason:['招生季度','招生季节','入学季节','入学季度'],
  level:['培养层次','教育层次'],
  duration:['学制','学制(年)','学制年限'],
  priorEducation:['以前学历','原学历','入学前学历'],
  graduationSchool:['毕业学校','原毕业学校','毕业院校'],
  birthDate:['出生日期','出生年月日','生日'],
  ethnicity:['民族','民族名称'],
  interests:['兴趣爱好','爱好'],
}
export type RegistryField = keyof typeof aliases
export type RegistryMap = Partial<Record<RegistryField, number>>
const keys = Object.keys(aliases) as RegistryField[]
export const registryFields: [RegistryField, string][] = keys.map(k => [k, aliases[k][0]])
const legacyColumns:RegistryField[] = ['name','gender','studentNo','phone','parentName','parentPhone','dorm','hometown','status','role','enrollDate']
const clean = (v?: string) => String(v ?? '').replace(/[\u200b\uFEFF]/g,'').trim()
const normalized = (v?: string) => clean(v).normalize('NFKC').toUpperCase()
const compact = (v?: string) => normalized(v).replace(/\s+/g,'')
const label = (v?:string) => compact(v).replace(/[*:]/g,'').replace(/\((?:必填|可选|选填|文本(?:格式)?|YYYY-MM-DD|男\/女|非必填)\)$/,'')
const fields = new Map(keys.flatMap(k => aliases[k].map(s => [label(s), k] as const)))
const forbidden = /身份证|证件|公民身份|社会保障|社保卡|社保号|护照号|户口簿号|银行|收入|经济来源|家庭困难|困难类型|资助|家庭地址|家庭住址|详细地址|邮编|邮政编码|户口所在地|户口性质|政治面貌/
export function blockedRegistryHeader(title:string) {
  return forbidden.test(label(title))
}

export function isSchoolHeader(head:string[]) {
  const titles = new Set(head.map(label))
  return titles.has('姓名') && titles.has('班级') &&
    ['招生年份','招生季度','所学专业','培养层次','家庭联系人姓名','家庭联系人电话','以前学历']
      .filter(title=>titles.has(title)).length >= 4
}

// Apply the same redaction to Excel in the worker and pasted spreadsheets.
// Keep the column positions and the header intact for manual review.
export function redactSchoolRows(rows:string[][]) {
  const h = rows.slice(0,100).findIndex(isSchoolHeader)
  if (h < 0) return rows
  const blocked = rows[h].flatMap((title,i) => blockedRegistryHeader(title) ? [i] : [])
  for (let r=h+1; r<rows.length; r++) {
    for (const c of blocked) if (c<rows[r].length) rows[r][c]=''
  }
  return rows
}
const badValue = /^(?:#公式无结果|#单元格错误|#日期错误|#数值精度异常|#REF!|#VALUE!|#N\/A|#DIV\/0!|#NAME\?)/i
const mapHeader = (head:string[]) => {
  const found: RegistryMap = {}
  head.forEach((s,i) => {
    const k = fields.get(label(s))
    if (!k) return
    const old = found[k]
    if (old === undefined || aliases[k].findIndex(t => label(t) === label(s)) < aliases[k].findIndex(t => label(t) === label(head[old]))) found[k] = i
  })
  // A family contact can be someone other than the father or mother.
  // If only one part is supplied, never complete the pair from another person.
  const family = (k:'parentName'|'parentPhone') =>
    head.findIndex(s=>label(s).startsWith('家庭联系人') && fields.get(label(s))===k)
  const contact = family('parentName'), phone = family('parentPhone')
  if (contact >= 0 || phone >= 0) {
    delete found.parentName
    delete found.parentPhone
    if (contact>=0) found.parentName=contact
    if (phone>=0) found.parentPhone=phone
  }
  return found
}

export function detectRegistry(rows:string[][], header?:number) {
  let index = header ?? -1
  if (header === undefined) {
    let best = 0
    rows.slice(0,100).forEach((row,i) => {
      const map = mapHeader(row)
      const score = Object.keys(map).length + (map.name === undefined ? 0 : 20)
      if (score > best) { index = i; best = score }
    })
  }
  const map: RegistryMap = index < 0 ? {} : mapHeader(rows[index] ?? [])
  if (index < 0) {
    const width = rows.reduce((w,row) => Math.max(w,row.length),0)
    legacyColumns.slice(0,width).forEach((k,i) => { map[k] = i })
  }
  return {header:index, map}
}

function selected(map:RegistryMap, field:RegistryField) {
  return (map[field] ?? -1) >= 0
}
function value(row:string[], map:RegistryMap, field:RegistryField) {
  return clean(row[map[field] ?? -1])
}

export function registryClasses(rows:string[][], header:number, map:RegistryMap):string[] {
  if (!selected(map,'className')) return []
  const classes = new Set<string>()
  for (const row of rows.slice(header+1)) {
    const cls = value(row,map,'className')
    if (cls && !badValue.test(cls) && fields.get(label(cls)) !== 'className') classes.add(cls)
  }
  return [...classes]
}

// Keep blank lines for exact source-row references. Handle quoted CSV and spreadsheet clipboard text.
export function parseRegistryText(input:string):string[][] {
  if (input.length > 2500000) throw Error('粘贴内容过长，请按班级拆分。')
  const src = input.replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n')
  const sample = src.split('\n',15)
  const separators = ['\t',',','，',';']
  const score = (s:string) => Math.max(...sample.map(line => line.split(s).length))
  const sep = sample.some(line => line.includes('\t')) ? '\t' : separators.sort((a,b)=>score(b)-score(a))[0]
  const rows:string[][] = []
  let row:string[] = [], part = '', quoted = false, cells = 0, extraLines = 0
  for (let i=0;i<=src.length;i++) {
    const c = src[i] ?? '\n'
    if (c === '"' && quoted && src[i+1] === '"') {part+='"'; i++; continue}
    if (c === '"' && (quoted || part==='')) {quoted=!quoted;continue}
    if (quoted || (c!==sep && c!=='\n')) {
      part+=c
      if (c==='\n') extraLines++
      continue
    }
    if (++cells>600000 || row.length>=512 || rows.length>=20000 || part.length>32000) throw Error('请按班级分表，检查行数、列数和分隔符。')
    row.push(clean(part).replace(/^'(?=[=+@＝＋－＠\d-])/,''))
    part=''
    if(c==='\n') {
      rows.push(row)
      row=[]
      for (let n=0;n<extraLines;n++) rows.push([])
      extraLines=0
    }
  }
  if (quoted) throw Error('第 '+(rows.length+1)+' 行双引号未闭合。')
  while(rows.length&&!rows.at(-1)?.some(Boolean))rows.pop()
  return redactSchoolRows(rows)
}

function date(input:string) {
  if (!input) return ''
  const m = normalized(input).match(/^(\d{4})[-/.年]?(\d{1,2})[-/.月]?(\d{1,2})日?(?:\s+00:00(?::00)?)?$/)
  if (!m) return null
  const iso = [m[1],m[2].padStart(2,'0'),m[3].padStart(2,'0')].join('-')
  return Number.isFinite(Date.parse(iso)) && new Date(iso).toISOString().slice(0,10)===iso ? iso : null
}

type Row = Omit<Student,'id'>
type RowRef = { row:number; values:Row; rawStatus:string }
export type RegistryPlan = {
  added:Row[]
  updated:Student[]
  issues:{row:number;message:string}[]
  temporary:number
  skipped:number
  excluded:number
  error:string
}

const identity = (v?:string) => normalized(v).replace(/^'(?=\d)/,'')
const numberKey = (v?:string) => identity(v).replace(/^0+(?=\d+$)/,'')
function index<T>(rows:T[], key:(item:T)=>string) {
  const result=new Map<string,T[]>()
  for (const row of rows) {
    const id=key(row)
    if (!id) continue
    const bucket = result.get(id)
    if (bucket) bucket.push(row)
    else result.set(id,[row])
  }
  return result
}
function validIdentifier(n:string) {
  return !(/^[+-]?(?:\d+\.?\d*|\.\d+)[Ee][+-]?\d+$|^\d+\.\d+$|^[=+@-]|[\s,，]|^\d{17}[\dX]$|^\d{15}$/.test(identity(n)))
}
const statuses = new Map<string,Student['status']>([
  ['在读','在读'],['在籍','在读'],['在校','在读'],['正常','在读'],['正常在校','在读'],['正常在籍','在读'],
  ['顶岗实习','顶岗实习'],['实习','顶岗实习'],['岗位实习','顶岗实习'],['休学','休学'],
])
const studyFields = ['major','admissionYear','admissionSeason','level','duration','priorEducation','graduationSchool','ethnicity','interests'] as const

export function planRegistry(rows:string[][], header:number, map:RegistryMap, students:Student[],
  options:{className?:string;fill?:boolean;allClasses?:boolean}={}): RegistryPlan {
  const result: RegistryPlan={added:[],updated:[],issues:[],temporary:0,skipped:0,excluded:0,error:''}
  const fail=(error:string)=>({...result,error})
  if (!rows.length) return fail('请先选择学籍表或粘贴学生名单。')
  if (header < -1 || header >= rows.length || !Number.isInteger(header)) return fail('请选择有效表头行。')
  if (!selected(map,'name')) return fail('未识别到姓名列，请调整表头或手动指定姓名列。')
  const head=rows[header]??[]
  const chosen=keys.filter(k=>selected(map,k))
  const columns=chosen.map(k=>map[k]!)
  if (columns.some(i=>!Number.isInteger(i)) || new Set(columns).size!==columns.length) return fail('同一列不能对应多个学籍字段。')
  if (columns.some(i=>blockedRegistryHeader(head[i]))) return fail('证件、家庭地址、经济情况及其他敏感列不可导入，请忽略这些列。')
  if (selected(map,'studentNo')&&fields.get(label(head[map.studentNo!]))==='schoolNo') return fail('请将学籍号映射到学籍号栏，避免在日常名单中公开。')
  if (head.some(s=>fields.get(label(s))==='className')&&fields.get(label(head[map.className??-1]))!=='className') return fail('表格含有班级列，请指定班级列以避免混班。')
  const parentLabels=[map.parentName,map.parentPhone].map(c=>label(head[c??-1]))
  const contacts = parentLabels.filter(Boolean).map(h=>h.match(/^(?:父亲|母亲|家庭联系人)/)?.[0]??'家长')
  if (new Set(contacts).size>1) return fail('请将监护人姓名与电话对应到同一位家长。')
  for (const k of chosen) {
    const h = label(head[map[k]!])
    if (h && head.filter(v=>label(v)===h).length>1) return fail('存在重复表头，请在原表中为重复列改名。')
  }
  const classes=registryClasses(rows,header,map)
  if (options.allClasses && options.className) return fail('合并全部班级时请取消单班筛选。')
  if (classes.length>1 && !options.className && !options.allClasses) return fail('识别到多个班级，请选择本次要导入的班级。')
  if (options.className && !classes.includes(options.className)) return fail('未找到所选班级，请重新选择。')
  const target = options.allClasses ? '' : options.className || classes[0]
  const width = Math.max(head.length,...columns.map(i=>i+1))
  const records:RowRef[]=[]
  const issue=(row:number,message:string)=>{result.issues.push({row,message})}
  for(let row=header+1;row<rows.length;row++){
    const line=rows[row]
    if(!line.some(clean))continue
    const get=(k:RegistryField)=>value(line,map,k)
    const cls=get('className')
    if (cls && target && cls!==target && !badValue.test(cls)) {result.excluded++;continue}
    if (classes.length&&!cls) {issue(row,'缺少班级，无法判断所属班级。');continue}
    if (cls && fields.get(label(cls))==='className') {issue(row,'请核对原表中的班级名称。');continue}
    if (header<0 && line.length>legacyColumns.length && line.slice(legacyColumns.length).some(clean)) {
      issue(row,'无表头的列数过多，请补上表头。');continue
    }
    if (header>=0 && line.length>width && line.slice(width).some(clean)) {
      issue(row,'数据列多于表头，请检查分隔符或列位置。');continue
    }
    const broken = chosen.find(k=>badValue.test(get(k)))
    if (broken) {issue(row,aliases[broken][0]+'含错误、超长数字或无结果公式，请按文本保存后核对。'); continue}
    const name=get('name'),gender=get('gender'),studentNo=get('studentNo'),schoolNo=get('schoolNo')
    if (!name || fields.get(label(name))==='name' || /^(?:小计|合计|总计|共计)|^[=+\-@\d]/u.test(normalized(name))) {issue(row,'请核对姓名列，排除空姓名、表头和汇总行。');continue}
    if (/^[GLJ]\d{17}[\dX]$/.test(identity(studentNo))) {issue(row,'学号疑似全国学籍号，请将该列映射为学籍号。');continue}
    if (!validIdentifier(studentNo)||!validIdentifier(schoolNo)) {issue(row,'编号格式异常，请保留文本格式，勿使用证件号、科学计数或小数。');continue}
    if (gender!=='' && gender!=='男' && gender!=='女') {issue(row,'性别请填男、女或留空。'); continue}
    const enrollDate=date(get('enrollDate'))
    if (enrollDate===null) {issue(row,'入学日期无效，请使用年-月-日。');continue}
    const birth=get('birthDate')
    const birthDate=/^\d{5,7}$/.test(normalized(birth))?null:date(birth)
    if (birthDate===null) {issue(row,'出生日期无效，请填写八位年月日或年-月-日。');continue}
    const rawStatus=get('status')
    const status=rawStatus?statuses.get(rawStatus):'在读'
    if (!status) {issue(row,'学籍状态无法识别，请核对或忽略该列。');continue}
    const phone=get('phone'),parentPhone=get('parentPhone')
    if([phone,parentPhone].some(p=>/\d[eE][+-]?\d+$/.test(p))) {issue(row,'电话为科学计数，请以文本格式保存。');continue}
    const values:Row={
      name,gender,studentNo,...(schoolNo?{schoolNo}:{}),enrollDate,status,phone,parentPhone,
      parentName:get('parentName'),dorm:get('dorm'),hometown:get('hometown'),role:get('role')
    }
    if (cls) values.sourceClass=cls
    if (birthDate) values.birthDate=birthDate
    for (const key of studyFields) {
      const entry=get(key)
      if (entry) values[key]=entry
    }
    records.push({row,rawStatus,values})
  }

  const existingNo=index(students,s=>identity(s.studentNo)), existingSchool=index(students,s=>identity(s.schoolNo))
  const existingName=index(students,s=>compact(s.name)), existingNumber=index(students,s=>numberKey(s.studentNo))
  const sourceNo=index(records,r=>identity(r.values.studentNo)), sourceSchool=index(records,r=>identity(r.values.schoolNo))
  const sourceName=index(records,r=>compact(r.values.name))
  const sourceNumber=index(records,r=>numberKey(r.values.studentNo))
  const matched=index(records,r=>existingNo.get(identity(r.values.studentNo))?.[0]?.id??existingSchool.get(identity(r.values.schoolNo))?.[0]?.id??'')
  const reserved=new Set([...existingNo.keys(),...sourceNo.keys()])
  let counter=1
  for (const {row,values:v,rawStatus} of records) {
    const no=identity(v.studentNo), school=identity(v.schoolNo), name=compact(v.name)
    const skip=(message:string)=>issue(row,message)
    if ((sourceNo.get(no)?.length??0)>1 || (sourceSchool.get(school)?.length??0)>1) {
      skip('表内学号或学籍号重复，请核对所有相关行。');continue
    }
    if (sourceNumber.get(numberKey(no))?.some(r=>r.row!==row && compact(r.values.name)===name)) {
      skip('表内同名学生学号仅前导零不同，请核对。');continue
    }
    const matchNo=existingNo.get(no)??[], matchSchool=existingSchool.get(school)??[]
    if (matchNo.length>1 || matchSchool.length>1) {skip('已有档案的编号不唯一，请核对。');continue}
    if (matchNo.length && matchSchool.length && matchNo[0].id!==matchSchool[0].id) {
      skip('学号和学籍号对应不同的学生。');continue
    }
    const old=matchNo[0]??matchSchool[0]
    if (old) {
      if ((matched.get(old.id)?.length??0)>1) {skip('同一档案有多条记录，请合并后再导入。');continue}
      const formalNo = !!no && !no.startsWith('临时-') && !matchNo.length &&
        matchSchool.length===1 && /^临时-\d{3,}$/.test(old.studentNo) && !existingNumber.has(numberKey(no))
      if (compact(old.name)!==name || (old.schoolNo&&school&&identity(old.schoolNo)!==school) ||
        (old.studentNo&&no&&identity(old.studentNo)!==no&&!formalNo)) {skip('姓名、学号或学籍号与已有档案冲突。');continue}
      if (!options.fill) {result.skipped++;continue}
      if (old.birthDate && v.birthDate && date(old.birthDate)!==v.birthDate) {
        skip('出生日期与已有档案不一致，请人工核对。');continue
      }
      if ((old.gender && v.gender && old.gender!==v.gender) ||
        (old.parentName && v.parentName && compact(old.parentName)!==compact(v.parentName)) ||
        (old.parentPhone && v.parentPhone && compact(old.parentPhone)!==compact(v.parentPhone))) {
        skip('性别或监护人信息不一致，请人工核对。');continue
      }
      const update={...old}
      if (formalNo) update.studentNo=v.studentNo
      for (const key of ['studentNo','schoolNo','phone','parentPhone','parentName','hometown','enrollDate','role','sourceClass','birthDate',...studyFields] as const) {
        if (!clean(old[key]) && v[key]) update[key]=v[key]
      }
      if ((!old.dorm || old.dorm==='待分配')&&v.dorm) update.dorm=v.dorm
      if (!old.gender&&v.gender) update.gender=v.gender
      if (!old.status&&rawStatus) update.status=v.status
      if (JSON.stringify(update)===JSON.stringify(old)) result.skipped++
      else result.updated.push(update)
      continue
    }
    if (no && existingNumber.get(numberKey(no))?.some(s=>compact(s.name)===name)) {
      skip('同名学生学号仅前导零不同，请对照原档案。');continue
    }
    const ambiguous=(s:Row)=>!(no && s.studentNo && !s.studentNo.startsWith('临时-')) && !(school && s.schoolNo)
    if (existingName.get(name)?.some(ambiguous) ||
      sourceName.get(name)?.some(r=>r.row!==row && ambiguous(r.values))) {
      skip('有同名学生，缺少可区分的学号或学籍号。');continue
    }
    const added={...v,dorm:v.dorm||'待分配'}
    if (!no) {
      do {added.studentNo='临时-'+String(counter++).padStart(3,'0')} while(reserved.has(identity(added.studentNo)))
      result.temporary++
    }
    result.added.push(added)
  }
  result.issues.sort((a,b)=>a.row-b.row)
  if (!records.length && !result.issues.length) return fail('所选范围没有学生信息。')
  return result
}

export function applyRegistry(students:Student[], plan:RegistryPlan, uid:()=>string):Student[] {
  if (plan.error || (!plan.added.length&&!plan.updated.length)) return students
  const updates=new Map(plan.updated.map(s=>[s.id,s]))
  return [...students.map(s=>updates.get(s.id)??s),...plan.added.map(s=>({...s,id:uid()}))]
}

async function blankTemplate(name:string, titles:string[], formatAsText:(column:number)=>boolean):Promise<Blob>{
  const {utils,write}=await import('xlsx')
  const book=utils.book_new()
  const sheet=utils.aoa_to_sheet([titles])
  sheet['!cols']=titles.map(title=>({wch:Math.max(title.length*2+4, /学籍号|证件号码|身份证号|银行卡号/.test(title)?28:/籍贯|专业|班级/.test(title)?24:18)}))
  const ref=utils.encode_range({s:{r:0,c:0},e:{r:200,c:titles.length-1}})
  sheet['!autofilter']={ref}
  // Explicit text cells protect zero-padded and long identifiers before data entry.
  for (let c=0;c<titles.length;c++) {
    if (!formatAsText(c)) continue
    for(let r=1;r<=200;r++) {
      sheet[utils.encode_cell({r,c})]={t:'s',v:'',z:'@'}
    }
  }
  sheet['!ref']=ref
  utils.book_append_sheet(book,sheet,name)
  const bytes=write(book,{type:'array',bookType:'xlsx',compression:true})
  return new Blob([bytes],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'})
}

export function registryTemplate():Promise<Blob>{
  const textFields = ['studentNo','schoolNo','phone','parentPhone','enrollDate','birthDate']
  return blankTemplate('学生学籍',registryFields.map(([,title])=>title),c=>textFields.includes(registryFields[c][0]))
}

export function schoolTemplate():Promise<Blob>{
  return blankTemplate('学籍信息录入表',schoolHeaders,c=>/学号|电话|证件号码|身份证号|卡号|邮编|出生日期/.test(schoolHeaders[c]))
}
