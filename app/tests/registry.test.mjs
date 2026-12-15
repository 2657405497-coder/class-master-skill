import { test } from 'node:test'
import assert from 'node:assert/strict'
import { utils, write, read } from 'xlsx'
import { registryFields, detectRegistry, planRegistry, registryClasses, parseRegistryText, applyRegistry, registryTemplate } from '../src/lib/registry.ts'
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
    hometown:'某地',dorm:'A101',role:'组长',enrollDate:'2026-09-01',status:'在读'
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
