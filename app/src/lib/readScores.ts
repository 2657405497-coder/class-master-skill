// Keep the parser off the UI thread. No formulas, macros or linked workbooks are executed.
import { read, SSF, type CellObject } from 'xlsx'

function text(cell?:CellObject):string {
  if(!cell)return ''
  if(cell.t==='e')return cell.w||'#单元格错误'
  if(cell.v==null||cell.t==='z')return cell.f?'#公式无结果':''
  if(cell.t==='b')return cell.v?'TRUE':'FALSE'
  const value=String(cell.v).trim()
  if(cell.t==='n'){
    const fmt=String(cell.z||'')
    if(fmt.replace(/"[^"]*"|\\.|\\?\[[^\]]*\]/g,'').includes('%'))return String(Number((Number(cell.v)*100).toFixed(10)))+'%'
    // Only trust display text for identifiers with a fixed width. Scores keep their native precision.
    if(cell.w&&/^0\d+$/.test(cell.w)&&Number(cell.w)===cell.v)return cell.w
    if(SSF.is_date(fmt))return '#日期或时间'
  }
  return value
}
export function parseScores(bytes:ArrayBuffer){
  const signature=new Uint8Array(bytes,0,Math.min(4,bytes.byteLength))
  if(!((signature[0]===0x50&&signature[1]===0x4b)||(signature[0]===0xd0&&signature[1]===0xcf)))throw Error('请选择 Excel 工作簿（.xls 或 .xlsx），其他格式请先在 Excel 中另存为 .xlsx。')
  let book
  try{
    book=read(bytes,{type:'array',dense:true,cellNF:true,cellFormula:true,cellHTML:false,sheetStubs:true,cellText:true})
  }catch{
    throw Error('无法打开这份工作簿。请确认文件完整、未加密，或另存为 .xlsx 后再试。')
  }
  const sheets:{name:string;rows:string[][];formulas:boolean}[]=[]
  let used=0,chars=0
  for(const [i,name] of book.SheetNames.entries()){
    if(book.Workbook?.Sheets?.[i]?.Hidden)continue
    const source=book.Sheets[name]?.['!data']
    if(!source)continue
    const rows:string[][]=[]
    let formulas=false
    source.forEach((row,r)=>{
      if(!row)return
      const line:string[]=[]
      row.forEach((cell,c)=>{
        if(cell?.f)formulas=true
        const value=text(cell)
        if(!value)return
        chars+=value.length
        if(r>19999||c>511||chars>5000000||value.length>32000)throw Error('工作表超出班级成绩范围，请仅保留成绩区域后导入。')
        while(line.length<c)line.push('')
        line.push(value)
      })
      if(!line.length)return
      used+=line.length
      if(used>600000)throw Error('表格数据过多，请按班级拆分工作簿再导入。')
      while(rows.length<r)rows.push([])
      rows.push(line)
    })
    if(rows.length)sheets.push({name,rows,formulas})
  }
  if(!sheets.length)throw Error('没有找到可读取的工作表，请确认成绩在可见的工作表中。')
  return sheets
}
