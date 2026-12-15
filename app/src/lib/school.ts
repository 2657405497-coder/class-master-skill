import JSZip from 'jszip'

export interface SchoolForm {
  id: number
  name: string
  category: string
  fields: string[]
  proseStart: number
  capacity: number
}
export interface SchoolDraft {
  year: number
  term: string
  classroom: string
  teacher: string
  rows: string[][]
}

// Separate short factual fields from the narrative fields eligible for wording suggestions.
function form(id:number, name:string, category:string, facts:string[], notes:string[], capacity=100):SchoolForm {
  return {id,name,category,fields:[...facts,...notes],proseStart:facts.length,capacity}
}
export const forms = [
  form(1,'班级公约','班级建设',['制定日期','讨论范围'],['共同目标','日常约定','执行与反馈','修订记录'],1),
  form(2,'班干部职责分工','班级建设',['岗位','姓名','任期','协作岗位'],['工作职责','交接事项']),
  form(3,'小组合作计划','班级建设',['小组名称','成员','负责人','实施周期'],['合作目标','任务分配','评价与反馈']),
  form(4,'新生入班记录','学生管理',['入班时间','学生姓名','接待人','协助同学'],['适应情况','需要的支持','后续安排']),
  form(5,'学生学籍异动登记表','学生管理',['学生姓名','学号','异动类别','办理时间'],['异动说明','办理情况','待办事项']),
  form(6,'学生成长跟进记录','学生管理',['学生姓名','记录时间','下次回访日期','跟进人'],['近期表现','支持措施','跟进结果']),
  form(7,'学业辅导记录','学生管理',['学生姓名','科目','辅导时间','辅导教师'],['学习难点','辅导内容','后续建议']),
  form(8,'学生成长档案','学生管理',['学生姓名','学号','记录日期','记录人'],['兴趣与特长','成长目标','阶段表现','学生自评']),
  form(9,'社团与志愿服务登记表','表格台账',['学生姓名','活动名称','活动时间','服务时长'],['参与内容','活动收获']),
  form(10,'学生请假与销假登记表','表格台账',['学生姓名','开始时间','结束时间','销假时间'],['请假事由','家校联系情况','备注']),
  form(11,'班级荣誉登记表','表格台账',['获得者','荣誉名称','颁发单位','获奖时间'],['事迹摘要','备注']),
  form(12,'班主任学期工作计划','计划总结',[],['班情分析','工作目标','重点任务','实施安排','评价与调整'],1),
  form(13,'班级月度工作安排','计划总结',['月份','负责人'],['本月目标','活动安排','分工与协作','月末回顾']),
  form(14,'班级周工作小结','计划总结',['周次','起止日期'],['本周工作','进展与困难','下周计划']),
  form(15,'班级活动方案','班级建设',['活动主题','时间','地点','参与对象'],['活动目标','准备与分工','活动流程','注意事项']),
  form(16,'班级活动总结','计划总结',['活动名称','时间','地点','参与人数'],['活动过程','成果与反馈','改进建议']),
  form(17,'班级值日登记表','表格台账',['值日日期','值日小组','负责人','检查人'],['任务分配','完成情况','交接事项']),
  form(18,'学生宿舍走访记录','学生管理',['走访时间','宿舍号','走访人','在场人员'],['走访情况','沟通内容','后续跟进']),
  form(19,'班级物品借还登记表','表格台账',['物品名称','数量','借用人','借用日期','归还日期','经办人'],['使用情况','备注']),
  form(20,'家访记录','家校沟通',['学生姓名','家访时间','参与人员','家访方式'],['家访目的','沟通情况','跟进安排']),
  form(21,'家长会发言提纲','家校沟通',['会议主题','会议日期'],['开场与班况','本阶段重点','家校协作建议','交流答疑'],1),
  form(22,'家长会记录','家校沟通',['会议时间','会议地点','主持人','出席人数'],['会议内容','家长反馈','后续事项']),
  form(23,'家长通知','家校沟通',['通知主题','发布日期','接收对象','反馈期限'],['通知内容','配合事项','回执要求'],1),
  form(24,'任课教师沟通记录','会议记录',['沟通时间','科目','任课教师','沟通方式'],['交流要点','协作安排','跟进情况']),
  form(25,'学生谈话记录','学生管理',['谈话时间','谈话地点','学生姓名'],['谈话内容','后续安排']),
  form(26,'家校联系记录','家校沟通',['学生姓名','联系时间','与学生关系','联系形式'],['沟通内容','家长反馈','跟进安排']),
  form(27,'班主任例会记录','会议记录',['会议时间','会议地点','主持人','参会人员'],['会议主题与内容','任务安排','落实情况']),
  form(28,'班干部会议记录','会议记录',['会议时间','会议地点','主持人','参会人员'],['会议要点','任务分工','跟进事项']),
  form(29,'主题班会记录','会议记录',['班会主题','时间','地点','主持人'],['班会目标','主要内容','学生反馈','后续安排']),
  form(30,'安全教育记录','安全应急',['教育主题','时间','地点','参加人员'],['教育内容','活动情况','后续提醒']),
  form(31,'安全隐患排查记录','安全应急',['排查时间','排查区域','检查人','复查时间'],['发现情况','处理措施','复查结果']),
  form(32,'突发事件处理记录','安全应急',['发生时间','地点','记录人','记录时间'],['已核实的经过','处理过程','沟通与报告','后续跟进']),
  form(33,'班主任学期工作总结','计划总结',[],['工作回顾','阶段成果','问题与反思','改进方向'],1),
]

export function newDraft(form:SchoolForm):SchoolDraft {
  const date = new Date(), month = date.getMonth()+1
  return {year:date.getFullYear()-(month<9?1:0),term:month===1||month>=9?'一':'二',
    classroom:'',teacher:'',rows:[form.fields.map(()=>'')]}
}
function semester(d:SchoolDraft) {
  return d.year+'—'+(d.year+1)+'学年　第'+d.term+'学期'
}
function records(d:SchoolDraft) {
  const filled=d.rows.filter(row=>row.some(v=>v.trim()))
  return filled.length?filled:[d.rows[0]]
}
export function formText(form:SchoolForm,d:SchoolDraft) {
  const lines=[form.name,semester(d),'班级　'+d.classroom+'　　班主任　'+d.teacher]
  const rows=records(d)
  rows.forEach((row,i)=>{
    lines.push('',rows.length>1?'第 '+(i+1)+' 条':'')
    form.fields.forEach((field,k)=>lines.push(field+'　'+row[k]))
  })
  return lines.join('\n')
}
function escapeXml(text:string) {
  return Array.from(text).filter(c=>/^[\t\n\r\u0020-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]$/u.test(c)).join('')
    .replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
    .replace(/\r\n?|\n/g,'</w:t><w:br/><w:t xml:space="preserve">')
}
function paragraph(text:string,kind:'title'|'term'|'info'|'label'|'text') {
  const title=kind==='title', label=kind==='label', heading=label||title
  const align=kind==='text'?'left':'center'
  const color=title?'203E36':label?'31594E':kind==='term'?'48665F':'222B29'
  const font=heading?'黑体':'宋体'
  const after=title?100:kind==='info'?260:kind==='term'?110:0
  const size=title?40:kind==='term'?22:24
  return '<w:p><w:pPr><w:spacing w:before="0" w:after="'+after+'" w:line="350" w:lineRule="auto"/><w:jc w:val="'+align+'"/></w:pPr>'+
    '<w:r><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:eastAsia="'+font+'"/>'+(heading?'<w:b/>':'')+
    '<w:color w:val="'+color+'"/><w:sz w:val="'+size+'"/></w:rPr><w:t xml:space="preserve">'+escapeXml(text)+'</w:t></w:r></w:p>'
}
const sides=['top','left','bottom','right']
const borders=[...sides,'insideH','insideV'].map(k=>'<w:'+k+' w:val="single" w:sz="6" w:color="8BA69D"/>').join('')
const margins=sides.map(k=>'<w:'+k+' w:w="135" w:type="dxa"/>').join('')
function table(form:SchoolForm,row:string[]) {
  const cells=form.fields.map((field,k)=>{
    const height=k<form.proseStart?715:Math.min(2900,Math.floor((11100-715*form.proseStart)/(form.fields.length-form.proseStart)))
    return '<w:tr><w:trPr><w:trHeight w:val="'+height+'" w:hRule="atLeast"/></w:trPr>'+
      '<w:tc><w:tcPr><w:tcW w:w="2020" w:type="dxa"/><w:shd w:val="clear" w:fill="EDF4F1"/><w:vAlign w:val="center"/></w:tcPr>'+paragraph(field,'label')+'</w:tc>'+
      '<w:tc><w:tcPr><w:tcW w:w="7620" w:type="dxa"/><w:vAlign w:val="center"/></w:tcPr>'+paragraph(row[k],'text')+'</w:tc></w:tr>'
  }).join('')
  return '<w:tbl><w:tblPr><w:tblW w:w="9640" w:type="dxa"/><w:jc w:val="center"/><w:tblBorders>'+borders+'</w:tblBorders>'+
    '<w:tblLayout w:type="fixed"/><w:tblCellMar>'+margins+'</w:tblCellMar></w:tblPr><w:tblGrid><w:gridCol w:w="2020"/><w:gridCol w:w="7620"/></w:tblGrid>'+cells+'</w:tbl>'
}
export async function schoolWord(form:SchoolForm,d:SchoolDraft) {
  if(!Number.isInteger(d.year)||d.year<1900||d.year>2199)throw Error('请填写正确的学年起始年份。')
  const rows=records(d)
  const pages=rows.map((row,i)=>{
    const number=rows.length>1?'　　'+(i+1)+' / '+rows.length:''
    const info='班级　'+(d.classroom.trim()||'____________')+'　　 班主任　'+(d.teacher.trim()||'________')
    return paragraph(form.name,'title')+paragraph(semester(d)+number,'term')+paragraph(info,'info')+table(form,row)
  }).join('<w:p><w:r><w:br w:type="page"/></w:r></w:p>')
  const xml='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
  const zip=new JSZip()
  zip.file('[Content_Types].xml',xml+'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>')
  zip.file('_rels/.rels',xml+'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>')
  zip.file('word/document.xml',xml+'<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>'+pages+
    '<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1133" w:bottom="1134" w:left="1133" w:header="567" w:footer="567" w:gutter="0"/></w:sectPr></w:body></w:document>')
  return zip.generateAsync({type:'blob',mimeType:'application/vnd.openxmlformats-officedocument.wordprocessingml.document',compression:'DEFLATE'})
}
export function saveDoc(blob:Blob,name:string) {
  const link=document.createElement('a')
  link.download=name.replace(/[\\/:*?"<>|]/g,'-')
  link.href=URL.createObjectURL(blob)
  link.click()
  setTimeout(()=>URL.revokeObjectURL(link.href),3000)
}
