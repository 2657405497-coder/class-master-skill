// Keep Excel decoding away from the UI. Only read saved formula values.
import { read, SSF, type CellObject } from 'xlsx'
import { redactSchoolRows, type RegistrySheet } from './registry.ts'

function cellText(cell: CellObject | undefined, date1904: boolean): string {
  if (!cell) return ''
  if (cell.t === 'e') return '#单元格错误'
  if (cell.v == null || cell.t === 'z') return cell.f ? '#公式无结果' : ''
  if (cell.t === 'n') {
    const value = Number(cell.v)
    if (SSF.is_date(String(cell.z ?? ''))) {
      const d = SSF.parse_date_code(value, { date1904 })
      return d && d.d ? [d.y, String(d.m).padStart(2, '0'), String(d.d).padStart(2, '0')].join('-') : '#日期错误'
    }
    // Excel may already have rounded a long numeric identifier before saving.
    if (!Number.isSafeInteger(value) || Math.abs(value) >= 1e15) return '#数值精度异常'
    if (cell.w && /^0\d+$/.test(cell.w) && Number(cell.w) === value) return cell.w
  }
  return String(cell.v).trim()
}

export function parseRegistryWorkbook(bytes: ArrayBuffer): RegistrySheet[] {
  if (bytes.byteLength > 20 * 1024 * 1024) throw Error('学籍表不能超过 20 MB，请按班级拆分。')
  const [a, b] = new Uint8Array(bytes, 0, Math.min(bytes.byteLength, 2))
  if (!((a === 0x50 && b === 0x4b) || (a === 0xd0 && b === 0xcf))) {
    throw Error('请选择 Excel 文件（.xlsx 或 .xls），其他格式请先另存为 .xlsx。')
  }
  let book
  try {
    book = read(bytes, { type:'array', dense:true, cellNF:true, cellFormula:true, cellHTML:false, sheetStubs:true })
  } catch {
    throw Error('无法打开这份学籍表。请确认文件未损坏、未加密，或另存为 .xlsx 后再试。')
  }
  const sheets: RegistrySheet[] = []
  const date1904 = !!book.Workbook?.WBProps?.date1904
  let count = 0, chars = 0, lines = 0
  for (const [i, name] of book.SheetNames.entries()) {
    if (book.Workbook?.Sheets?.[i]?.Hidden) continue
    const rows: string[][] = []
    let formulas = false
    book.Sheets[name]?.['!data']?.forEach((row, r) => {
      const cells: string[] = []
      row?.forEach((cell, c) => {
        if (cell?.f) formulas = true
        const value = cellText(cell, date1904)
        if (!value) return
        chars += value.length
        if (r >= 20000 || c >= 512 || value.length > 32000 || chars > 5000000) {
          throw Error('表格范围过大，请仅保留所需学籍列，按班级分表导入。')
        }
        while (cells.length < c) cells.push('')
        cells.push(value)
      })
      if (!cells.length) return
      count += cells.length
      lines += r + 1 - rows.length
      if (count > 600000 || lines > 50000) throw Error('单元格过多，请按班级拆分。')
      while (rows.length < r) rows.push([])
      rows.push(cells)
    })
    if (rows.length) sheets.push({ name, rows: redactSchoolRows(rows), formulas })
  }
  if (!sheets.length) throw Error('没有可读取的工作表，请确认数据在可见的工作表中。')
  return sheets
}

if (typeof self !== 'undefined') {
  self.onmessage = (event: MessageEvent<ArrayBuffer>) => {
    try { self.postMessage({ sheets: parseRegistryWorkbook(event.data) }) }
    catch (e) { self.postMessage({ error: e instanceof Error ? e.message : '无法读取学籍表。' }) }
  }
}
