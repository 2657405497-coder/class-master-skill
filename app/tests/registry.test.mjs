import { test } from 'node:test'
import assert from 'node:assert/strict'
import { utils, write, read } from 'xlsx'
import { registryFields, detectRegistry, planRegistry, registryClasses, parseRegistryText, applyRegistry, registryTemplate, schoolHeaders, schoolTemplate, isSchoolHeader, blockedRegistryHeader } from '../src/lib/registry.ts'
import { parseRegistryWorkbook } from '../src/lib/readRegistry.worker.ts'

function plan(source,students=[],options={}) {
  const rows=typeof source==='string'?parseRegistryText(source):source
  const {header,map}=detectRegistry(rows)
  return planRegistry(rows,header,map,students,options)
}
function workbook(lines,bookType='xlsx') {
  const book=utils.book_new()
  utils.book_append_sheet(book,utils.aoa_to_sheet([['封面']]),'封面')
  utils.book_append_sheet(book,utils.aoa_to_sheet(lines),'学籍表')
  utils.book_append_sheet(book,utils.aoa_to_sheet([['隐藏表']]),'内部')
  book.Workbook={Sheets:[{}, {}, {Hidden:1}]}
  return write(book,{bookType,type:'array'})
}

test('学籍表标题、乱序列、别名、多班过滤和空班级核对',()=>{
  const lines=[
    ['示例学籍表'],[],['序号','行政班','学生姓名','性 别','学生学号','全国学籍号','学生联系电话','监护人1姓名','监护人1联系电话','证件号码','籍贯','寝室号','班级职务','入学时间','学籍状态'],
    ['1','一班','同学甲','女','001','G00A','010-001','家长甲','010-101','未导入','某地','A101','组长','2026年9月1日','在籍'],
    ['2','二班','同学乙','男','001'],['3','','同学丙','男','002'],
  ]
  const {header,map}=detectRegistry(lines)
  assert.equal(header,2)
  assert.equal(map.studentNo,4)
  assert.equal(map.schoolNo,5)
  assert.deepEqual(registryClasses(lines,header,map),['一班','二班'])
  assert.match(plan(lines).error,/多个班级/)
  assert.match(planRegistry(lines,header,{...map,className:-1},[]).error,/混班/)
  assert.match(plan(lines,[],{className:'另一个班'}).error,/未找到/)
  const result=plan(lines,[],{className:'一班'})
  assert.deepEqual(result.added,[{
    name:'同学甲',gender:'女',studentNo:'001',schoolNo:'G00A',phone:'010-001',parentName:'家长甲',parentPhone:'010-101',
    hometown:'某地',dorm:'A101',role:'组长',enrollDate:'2026-09-01',status:'在读',sourceClass:'一班'
  }])
  assert.equal(result.excluded,1)
  assert.equal(result.issues[0].row,5)
})

test('Excel 新旧格式、可见表、固定宽度学号、日期格式、缺失公式结果与长数字',()=>{
  for (const type of ['xlsx','xls']) {
    const sheets=parseRegistryWorkbook(workbook([
      ['标题'],[],['姓名','学号','入学日期'],['同学甲',{t:'n',v:7,z:'0000'},{t:'n',v:45292,z:'yyyy-mm-dd'}],
      ['同学乙',{t:'n',v:10**16}],
    ],type))
    assert.deepEqual(sheets.map(s=>s.name),['封面','学籍表'])
    const result=plan(sheets[1].rows)
    assert.equal(result.added[0].studentNo,'0007')
    assert.equal(result.added[0].enrollDate,'2024-01-01')
    assert.equal(result.issues[0].row,4)
  }
  const [,{formulas,rows}]=parseRegistryWorkbook(workbook([
    ['姓名','学号'],['同学甲',{t:'n',v:8,f:'4+4'}],['同学乙',{t:'n',f:'5+5'}]
  ]))
  assert.equal(formulas,true)
  assert.equal(plan(rows).added[0].studentNo,'8')
  assert.equal(plan(rows).issues[0].row,2)
  assert.throws(()=>parseRegistryWorkbook(new ArrayBuffer(3)),/Excel/)
})

test('Excel 空模板预设文本格式，只有表头，无示例个人资料',async()=>{
  const buffer=await(await registryTemplate()).arrayBuffer()
  assert.deepEqual(parseRegistryWorkbook(buffer)[0].rows,[registryFields.map(([,title])=>title)])
  const sheet=read(buffer,{type:'array',cellNF:true}).Sheets['学生学籍']
  for (const addr of ['C2','D2','F2','H2','M2']) assert.equal(sheet[addr].z,'@')
})

test('CSV 与粘贴可包含前导零、BOM、转义引号、换行与中文逗号，无表头兼容原列序',()=>{
  const source='\uFEFF姓名,性别,学号,家长姓名,籍贯\r\n同学甲,女,\'001,"甲""家长,甲","甲\n乙"\r\n乙,不明,002'
  const result=plan(source)
  assert.equal(result.added[0].studentNo,'001')
  assert.equal(result.added[0].parentName,'甲"家长,甲')
  assert.equal(result.added[0].hometown,'甲\n乙')
  assert.equal(result.issues[0].row,3)
  assert.equal(plan('同学乙\t男\t002').added[0].studentNo,'002')
  assert.equal(plan('姓名，学号\n学生甲，123').added[0].gender,'')
  assert.throws(()=>parseRegistryText('姓名,学号\n"同学甲,123'),/未闭合/)
  assert.equal(plan('姓名,学号\n同学甲,001,错列').issues.length,1)
})

test('拒绝身份证号映射、误用学籍号、重复表头或错误的手动列选择',()=>{
  const rows=[['姓名','身份证号','学籍号'],['甲','任意','G01']]
  const {header,map}=detectRegistry(rows)
  assert.match(planRegistry(rows,header,{name:0,studentNo:1},[]).error,/证件/)
  assert.match(planRegistry(rows,header,{name:0,studentNo:2},[]).error,/学籍号/)
  assert.match(planRegistry(rows,header,{...map,role:0},[]).error,/同一列/)
  assert.match(plan('姓名,学号,学号\n甲,1,2').error,/重复/)
  for (const bad of ['1.23E+7','9'.repeat(18),'9'.repeat(15),'=1+1']) {
    const result=plan([['姓名','学号'],['甲',bad]])
    assert.equal(result.added.length,0)
    assert.equal(result.issues.length,1)
  }
})

test('学籍号不作为日常学号，临时学号不与手动学号冲突，同名有唯一标识才能区分',()=>{
  const source='姓名,学号,学籍号\n甲,,G01\n甲,,G02\n乙,临时-001,'
  const result=plan(source)
  assert.deepEqual(result.added.map(s=>s.studentNo),['临时-002','临时-003','临时-001'])
  assert.equal(result.temporary,2)
  let id=0
  const students=applyRegistry([],result,()=>String(++id))
  assert.equal(plan(source,students).skipped,3)
  assert.equal(plan('姓名\n甲',students).issues.length,1)
  assert.equal(plan('姓名\n甲\n甲').added.length,0)
  assert.equal(plan('姓名,学号\n甲,D01\n甲,D02').added.length,2)
})

test('学籍号与姓名均匹配且主动补全时才可以转正式学号，保留关联 ID',()=>{
  const students=[{id:'a',name:'同学甲',studentNo:'临时-001',schoolNo:'G01'},{id:'b',name:'同学乙',studentNo:'002'}]
  const preview=(row,fill=true)=>plan('姓名,学号,学籍号\n'+row,students,{fill})
  assert.equal(preview('同学甲,001,G01',false).updated.length,0)
  assert.deepEqual(preview('同学甲,001,G01').updated,[{...students[0],studentNo:'001'}])
  for (const bad of ['同学甲,002,G01','同学甲,2,G01','同学乙,001,G01','同学甲,001,']) {
    const result=preview(bad)
    assert.equal(result.issues.length,1)
    assert.equal(result.updated.length+result.added.length,0)
  }
})

test('重复编号、交叉身份和学号前导零冲突均不得静默合并',()=>{
  const same=plan('姓名,学号\n甲,S01\n乙,Ｓ０１')
  assert.equal(same.added.length,0)
  assert.equal(same.issues.length,2)
  const students=[{id:'1',name:'甲',studentNo:'001',schoolNo:'G01'},{id:'2',name:'乙',studentNo:'002',schoolNo:'G02'}]
  for (const line of ['甲,001,G02','乙,001,G01','甲,1,','甲,007,G01','甲,001,G03']) {
    const r=plan('姓名,学号,学籍号\n'+line,students,{fill:true})
    assert.equal(r.issues.length,1)
    assert.equal(applyRegistry(students,r,()=>''),students)
  }
})

test('仅新增默认不动旧档，明确补全才填空值，保留原编号、原联系渠道和关联记录',()=>{
  const old={id:'old',name:'甲',studentNo:'001',phone:'010-999',gender:'',status:'休学',dorm:'待分配'}
  const students=[old]
  const rows='姓名,学号,学籍号,电话,性别,宿舍\n甲,001,G01,010-101,女,A01\n乙,002,G02,010-201,男,B01'
  const only=plan(rows,students)
  assert.equal(only.skipped,1)
  assert.equal(only.updated.length,0)
  const expanded=plan(rows,students,{fill:true})
  assert.equal(expanded.updated.length,1)
  const next=applyRegistry(students,expanded,()=> 'new')
  assert.deepEqual(next[0],{...old,schoolNo:'G01',gender:'女',dorm:'A01'})
  assert.equal(next[1].id,'new')
  assert.equal(students.length,1)
  assert.equal(old.schoolNo,undefined)
  assert.equal(plan(rows,next,{fill:true}).skipped,2)
})

test('拒绝错误日期、状态和科学计数手机号，不自动猜性别',()=>{
  const result=plan('姓名,状态,入学日期,手机\n同学甲,休学,2024/2/29,\n同学乙,,2025-02-29,\n同学丙,未知,,\n同学丁,,,1.23E+10')
  assert.equal(result.added.length,1)
  assert.equal(result.added[0].gender,'')
  assert.equal(result.added[0].enrollDate,'2024-02-29')
  assert.equal(result.issues.length,3)
})

function schoolRow(fields={}) {
  const sample={
    '*姓名':'模拟甲','*性别':'女','*出生日期':'20080229','*民族':'示例民族','*联系电话':'010-001',
    '*招生年份':'2026','*招生季度':'秋季','*所学专业':'示例专业','*班级':'示例甲班','*培养层次':'示例层次',
    '学号':'0001','*学制':'三年','*以前学历':'初中','毕业学校':'示例学校','兴趣爱好':'绘画',
    '*家庭联系人姓名':'家庭联系人甲','*家庭联系人电话':'010-002','父亲姓名':'示例父亲','母亲姓名':'示例母亲',
    ...fields,
  }
  return schoolHeaders.map(title=>blockedRegistryHeader(title)?'不得进入客户端':sample[title]??'')
}

test('全日制学籍信息录入表按原来的 44 列导入，隐藏字典、证件及经济数据不进入预览',()=>{
  assert.equal(schoolHeaders.length,44)
  assert.equal(isSchoolHeader(schoolHeaders),true)
  assert.equal(isSchoolHeader(['姓名','班级','学号','家庭联系人电话']),false)
  for(const type of ['xls','xlsx']){
    const sheets=parseRegistryWorkbook(workbook([['新生登记'],schoolHeaders,schoolRow()],type))
    assert.equal(sheets.length,2)
    assert.equal(JSON.stringify(sheets).includes('不得进入客户端'),false)
    const rows=sheets[1].rows
    const {header,map}=detectRegistry(rows)
    assert.equal(header,1)
    assert.equal(map.studentNo,13)
    assert.equal(map.phone,7)
    assert.equal(map.parentName,25)
    assert.equal(map.parentPhone,28)
    assert.equal(map.schoolNo,undefined)
    assert.equal(map.hometown,undefined)
    const result=plan(rows)
    assert.deepEqual(result.issues,[])
    assert.deepEqual(result.added,[{
      name:'模拟甲',gender:'女',studentNo:'0001',phone:'010-001',parentName:'家庭联系人甲',parentPhone:'010-002',
      sourceClass:'示例甲班',major:'示例专业',admissionYear:'2026',admissionSeason:'秋季',level:'示例层次',duration:'三年',
      priorEducation:'初中',graduationSchool:'示例学校',birthDate:'2008-02-29',ethnicity:'示例民族',interests:'绘画',
      hometown:'',role:'',status:'在读',dorm:'待分配',enrollDate:''
    }])
  }
})

test('多行政班明确合并才可建教学班，保留每位学生的原班级，不合并重复学号或归属不明的行',()=>{
  const rows=[schoolHeaders,schoolRow(),schoolRow({'*姓名':'模拟乙','*班级':'示例乙班','学号':'0002'}),
    schoolRow({'*姓名':'模拟丙','*班级':'','学号':'0003'})]
  assert.match(plan(rows).error,/多个班级/)
  assert.match(plan(rows,[],{allClasses:true,className:'示例甲班'}).error,/单班/)
  const single=plan(rows,[],{className:'示例乙班'})
  assert.deepEqual(single.added.map(s=>s.name),['模拟乙'])
  assert.equal(single.excluded,1)
  const merged=plan(rows,[],{allClasses:true})
  assert.deepEqual(merged.added.map(s=>s.sourceClass),['示例甲班','示例乙班'])
  assert.equal(merged.issues[0].row,3)
  assert.equal(merged.excluded,0)
  rows[2][13]='0001'
  const duplicate=plan(rows,[],{allClasses:true})
  assert.equal(duplicate.issues.length,3)
  assert.equal(duplicate.added.length,0)
})

test('打乱顺序的全日制粘贴表也可识别，敏感字段在手动映射时仍不可选',()=>{
  const header=schoolHeaders.map(s=>s.replace('*','＊ ')).reverse()
  const rows=parseRegistryText([header,schoolRow().reverse()].map(r=>r.join('\t')).join('\n'))
  assert.equal(isSchoolHeader(rows[0]),true)
  assert.equal(JSON.stringify(rows).includes('不得进入客户端'),false)
  assert.equal(plan(rows).added[0].phone,'010-001')
  for(const title of ['证件号码','父亲身份证号','社保卡号','银行卡号','家庭地址','家庭人均收入（元）','家庭经济来源','户口所在地-市']){
    const raw=[['姓名',title],['模拟乙','敏感信息']]
    assert.match(planRegistry(raw,0,{name:0,major:1},[]).error,/敏感/)
  }
})

test('家庭联系人的姓名和电话不得自动混用父母资料',()=>{
  const rows=[['姓名','父亲姓名','母亲电话','家庭联系人姓名','家庭联系人电话','家长姓名','家长电话'],
    ['模拟甲','家长甲','010-100','联系甲','010-200','家长乙','010-300']]
  assert.equal(plan(rows).added[0].parentName,'联系甲')
  assert.equal(plan(rows).added[0].parentPhone,'010-200')
  assert.match(planRegistry(rows,0,{name:0,parentName:1,parentPhone:4},[]).error,/同一位家长/)
  assert.match(planRegistry(rows,0,{name:0,parentName:1,parentPhone:2},[]).error,/同一位家长/)
  assert.equal(plan('姓名,父亲姓名,家庭联系人电话\n甲,家长甲,010-100').added[0].parentName,'')
  assert.equal(plan('姓名,母亲电话,家庭联系人姓名\n甲,010-100,家长甲').added[0].parentPhone,'')
})

test('扩展档案支持补空且不覆盖旧专业，出生日期支持八位年月日，错误及冲突行可定位',()=>{
  const old={id:'demo',name:'模拟甲',studentNo:'0001',major:'已有专业'}
  const rows=[schoolHeaders,schoolRow()]
  assert.equal(plan(rows,[old]).updated.length,0)
  const merged=plan(rows,[old],{fill:true}).updated[0]
  assert.equal(merged.id,'demo')
  assert.equal(merged.major,'已有专业')
  assert.equal(merged.birthDate,'2008-02-29')
  assert.equal(merged.sourceClass,'示例甲班')
  assert.equal(plan(rows,[merged],{fill:true}).skipped,1)
  assert.match(plan(rows,[{...old,birthDate:'2008-03-01'}],{fill:true}).issues[0].message,/出生日期/)
  for(const birth of ['20090229','200811','20081307','2008年2月32日']){
    assert.match(plan([schoolHeaders,schoolRow({'*出生日期':birth})]).issues[0].message,/出生日期/)
  }
})

test('全日制空白模板只有一个可见表，44 列准确，编号与电话预设为文本',async()=>{
  const buffer=await(await schoolTemplate()).arrayBuffer()
  const book=read(buffer,{type:'array',cellNF:true})
  assert.deepEqual(book.SheetNames,['学籍信息录入表'])
  assert.deepEqual(parseRegistryWorkbook(buffer)[0].rows,[schoolHeaders])
  const sheet=book.Sheets[book.SheetNames[0]]
  assert.equal(sheet.AR1.v,'备注3')
  for(const column of ['C','D','H','N','AA','AC','AG','AH','AK','AM','AO']) assert.equal(sheet[column+'2'].z,'@')
})

test('完整花名册再导入时保留学生的来源班级及原学号',()=>{
  const p=plan('姓名,性别,学号,来源班级,所学专业,出生日期\n示范甲,男,003,设计一班,设计,2010-03-04')
  assert.equal(p.added[0].sourceClass,'设计一班')
  assert.equal(p.added[0].studentNo,'003')
  assert.equal(p.added[0].major,'设计')
})
