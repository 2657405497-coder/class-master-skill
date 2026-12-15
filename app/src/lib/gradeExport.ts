import JSZip from 'jszip'

export type GradeSheet = {
  className: string
  exam: string
  subjects: string[]
  rows: { name: string; studentNo: string; scores: (number | null)[] }[]
}

// The workbook is produced entirely on the teacher's device. Only fields above are serialized.
const main = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main'
const office = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships'
const part = 'http://schemas.openxmlformats.org/package/2006/relationships'
const mime = 'application/vnd.openxmlformats-officedocument.spreadsheetml'
const declaration = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
const heat = ['F9D4C9', 'FBE8B6', 'CDE8E2', '82C9AF']
const bands = ['低于 60 分', '60 至不足 75 分', '75 至不足 90 分', '90 至 100 分']
const colors = ['163F41', '286B60', '368074', 'F4F8F8', 'FFFFFF', 'E8F3EF', 'FFF1DF', ...heat]

function escapeXml(value: string) {
  return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
}

// Excel decodes _xHHHH_ escapes even inside inline strings. Keep literal sequences intact.
function literal(value: string) {
  const clean = Array.from(value).filter(c => {
    const n = c.codePointAt(0)!
    return n === 9 || n === 10 || n === 13 || (n >= 32 && n !== 0xfffe && n !== 0xffff && !(n >= 0xd800 && n <= 0xdfff))
  }).join('')
  return escapeXml(clean.replace(/_x([a-f0-9]{4})_/gi, '_x005F_x$1_'))
}

// One-based column numbers throughout, including subjects beyond Z.
function column(n: number) {
  let result = ''
  while (n > 0) {
    n--
    result = String.fromCharCode(65 + (n % 26)) + result
    n = Math.floor(n / 26)
  }
  return result
}
function textWidth(s: string) {
  return Array.from(s).reduce((n, c) => n + (c.charCodeAt(0) > 127 ? 2 : 1), 0)
}
function widthOf(header: string, entries: string[] = [], minimum = 16) {
  return Math.min(48, entries.reduce((n, s) => Math.max(n, textWidth(s) + 3), Math.max(minimum, textWidth(header) + 5)))
}

function style(font: number, color: number, format = 0) {
  const border = font === 1 ? 0 : 1
  return `<xf numFmtId="${format}" fontId="${font}" fillId="${color + 2}" borderId="${border}" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>`
}
const styles = {
  normal: '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>',
  title: style(1, 0),
  heading: style(2, 1),
  summaryHeading: style(2, 2),
  id: style(3, 4, 49),
  altId: style(3, 3, 49),
  body: style(0, 4),
  altBody: style(0, 3),
  input: style(0, 5),
  total: style(4, 5),
  average: style(4, 5, 164),
  rank: style(5, 6),
  percent: style(4, 5, 10),
  note: style(3, 3),
  heat0: style(6, 7),
  heat1: style(6, 8),
  heat2: style(6, 9),
  heat3: style(6, 10),
}
type Style = keyof typeof styles
const styleId = new Map(Object.keys(styles).map((name, i) => [name, i]))
const bandStyles: Style[] = ['heat0', 'heat1', 'heat2', 'heat3']
function styleSheet() {
  const font = (color: string, size: number, bold = false) =>
    `<font><name val="微软雅黑"/><sz val="${size}"/><color rgb="FF${color}"/>${bold ? '<b/>' : ''}</font>`
  const fonts = [font('213C42', 11), font('FFFFFF', 14, true), font('FFFFFF', 11, true), font('405C63', 10),
    font('135349', 11, true), font('88441E', 11, true), font('193736', 10, true)]
  const solid = (color: string) => `<patternFill patternType="solid"><fgColor rgb="FF${color}"/><bgColor rgb="FF${color}"/></patternFill>`
  const border = ['left', 'right', 'top', 'bottom'].map(side =>
    `<${side} style="thin"><color rgb="FFE1EAEA"/></${side}>`).join('')
  const xfs = Object.values(styles)
  return `<styleSheet xmlns="${main}">
    <numFmts count="1"><numFmt numFmtId="164" formatCode="0.00"/></numFmts>
    <fonts count="${fonts.length}">${fonts.join('')}</fonts>
    <fills count="${colors.length + 2}">
      <fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>
      ${colors.map(c => `<fill>${solid(c)}</fill>`).join('')}
    </fills>
    <borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border>${border}<diagonal/></border></borders>
    <cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
    <cellXfs count="${xfs.length}">${xfs.join('')}</cellXfs>
    <cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
    <dxfs count="5">${[...heat, 'FFFFFF'].map(c => `<dxf><fill>${solid(c)}</fill></dxf>`).join('')}</dxfs>
  </styleSheet>`
}

// User text is always inlineStr, never executable. Formulae only use internal addresses.
type Value = string | number | null
function cell(ref: string, style: Style, value: Value, formula?: string) {
  const tag = `<c r="${ref}" s="${styleId.get(style)}"`
  if (formula) {
    const cache = typeof value === 'number' ? value : literal(value ?? '')
    return `${tag} t="${typeof value === 'number' ? 'n' : 'str'}"><f>${escapeXml(formula)}</f><v>${cache}</v></c>`
  }
  if (value === null) return tag + '/>'
  if (typeof value === 'number') return `${tag}><v>${value}</v></c>`
  return `${tag} t="inlineStr"><is><t xml:space="preserve">${literal(value)}</t></is></c>`
}
function row(n: number, cells: string[], height = 23) {
  return `<row r="${n}" ht="${height}" customHeight="1">${cells.join('')}</row>`
}
function heading(n: number, headers: string[], summary = headers.length) {
  return row(n, headers.map((h, i) => cell(column(i + 1) + n, i < summary ? 'heading' : 'summaryHeading', h)), 34)
}
type Sheet = {
  name: string; title: string; color: string; widths: number[]; rows: string[]
  fixedColumns: number; fixedRows: number; filter?: string; afterMerge?: string
}
function sheetXml(s: Sheet) {
  const end = column(s.widths.length)
  const start = column(s.fixedColumns + 1) + (s.fixedRows + 1)
  const cols = s.widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`)
  const lines = Math.ceil((textWidth(s.title) * 1.5 + 4) / s.widths.reduce((a, b) => a + b, 0))
  const title = row(1, [cell('A1', 'title', s.title)], Math.min(408, Math.max(38, lines * 24)))
  return `<worksheet xmlns="${main}">
    <sheetPr><tabColor rgb="FF${s.color}"/><pageSetUpPr fitToPage="1"/></sheetPr>
    <dimension ref="A1:${end}${s.rows.length + 1}"/>
    <sheetViews><sheetView showGridLines="0" workbookViewId="0">
      <pane xSplit="${s.fixedColumns}" ySplit="${s.fixedRows}" topLeftCell="${start}" activePane="bottomRight" state="frozen"/>
      <selection pane="bottomRight" activeCell="${start}" sqref="${start}"/>
    </sheetView></sheetViews>
    <sheetFormatPr defaultRowHeight="23"/><cols>${cols.join('')}</cols>
    <sheetData>${title}${s.rows.join('')}</sheetData>
    ${s.filter ? `<autoFilter ref="${s.filter}"/>` : ''}
    <mergeCells count="1"><mergeCell ref="A1:${end}1"/></mergeCells>
    ${s.afterMerge ?? ''}
    <pageMargins left="0.3" right="0.3" top="0.45" bottom="0.45" header="0.2" footer="0.2"/>
    <pageSetup paperSize="9" orientation="landscape" fitToWidth="1" fitToHeight="0"/>
    <headerFooter><oddFooter>&amp;L&amp;A&amp;R第 &amp;P 页，共 &amp;N 页</oddFooter></headerFooter>
  </worksheet>`
}

function title(m: GradeSheet, page: string) {
  return [m.className, m.exam, page].filter(Boolean).join('   ·   ')
}
function tableWidths(m: GradeSheet) {
  return [
    widthOf('学号', m.rows.map(r => r.studentNo), 20),
    widthOf('姓名', m.rows.map(r => r.name)),
    ...m.subjects.map(s => widthOf(s, [], 18)),
  ]
}
function scoreValidation(range: string) {
  return `<dataValidations count="1">
    <dataValidation type="decimal" operator="between" allowBlank="1" showInputMessage="1" showErrorMessage="1" errorStyle="stop"
      promptTitle="百分制成绩" prompt="可录入小数，缺考请留空。零分请填 0。" errorTitle="请核对分数" error="请输入 0 至 100 之间的分数，或将单元格留空。" sqref="${range}">
      <formula1>0</formula1><formula2>100</formula2>
    </dataValidation>
  </dataValidations>`
}

const recorded = (value: number | null): value is number => value !== null
function sum(scores: number[]) {
  return Number(scores.reduce((a, b) => a + b, 0).toFixed(10))
}
function scoresSheet(m: GradeSheet, template: boolean): Sheet {
  const count = m.subjects.length
  const headers = ['学号', '姓名', ...m.subjects]
  const widths = tableWidths(m)
  if (!template) {
    headers.push('总分', '平均分', '名次')
    widths.push(14, 14, 12)
  }
  const end = column(count + 2)
  const totalCol = column(count + 3)
  const last = m.rows.length + 2
  const totals = template ? [] : m.rows.map(r => r.scores.every(recorded) ? sum(r.scores) : null)
  const ranked = totals.filter(recorded).sort((a, b) => b - a)
  const ranks = new Map<number, number>()
  ranked.forEach((score, i) => { if (!ranks.has(score)) ranks.set(score, i + 1) })
  const rows = [heading(2, headers, count + 2)]
  m.rows.forEach((student, i) => {
    const n = i + 3
    const body = i % 2 ? 'altBody' : 'body'
    const cells = [
      cell('A' + n, i % 2 ? 'altId' : 'id', student.studentNo),
      cell('B' + n, body, student.name),
      ...m.subjects.map((_, j) => cell(column(j + 3) + n, template ? 'input' : body, template ? null : student.scores[j])),
    ]
    if (!template) {
      const valid = student.scores.filter(recorded)
      const avg = valid.length ? sum(valid) / valid.length : null
      const total = totals[i]
      const range = 'C' + n + ':' + end + n
      const ref = totalCol + n
      // RANK ignores empty-string formula results, so only complete rows can enter the ranking.
      cells.push(
        cell(ref, 'total', total, `IF(COUNT(${range})=${count},ROUND(SUM(${range}),10),"")`),
        cell(column(count + 4) + n, 'average', avg, `IF(COUNT(${range}),AVERAGE(${range}),"")`),
        cell(column(count + 5) + n, 'rank', total === null ? null : ranks.get(total)!,
          `IF(ISNUMBER(${ref}),RANK(${ref},$${totalCol}$3:$${totalCol}$${last},0),"")`),
      )
    }
    rows.push(row(n, cells))
  })
  return {
    name: template ? '成绩录入' : '成绩表',
    title: title(m, template ? '成绩录入' : '成绩表'),
    widths, rows, color: '286B60', fixedColumns: 2, fixedRows: 2,
    filter: `A2:${column(headers.length)}${last}`,
    afterMerge: last > 2 ? scoreValidation(`C3:${end}${last}`) : '',
  }
}

function statsSheet(m: GradeSheet): Sheet {
  const headers = ['科目', '参评人数', '未录入', '平均分', '最高分', '最低分', '及格率（≥60）', '优秀率（≥85）']
  const widths = [widthOf('科目', m.subjects, 21), 14, 12, 13, 13, 13, 19, 19]
  const rows = [heading(2, headers, 3)]
  m.subjects.forEach((name, i) => {
    const n = i + 3
    const col = column(i + 3)
    const range = `'成绩表'!${col}3:${col}${Math.max(3, m.rows.length + 2)}`
    const scores = m.rows.map(r => r.scores[i]).filter(recorded)
    const count = scores.length
    const body = i % 2 ? 'altBody' : 'body'
    const metric = (letter: string, style: Style, value: number, calc: string) =>
      cell(letter + n, style, count ? value : null, `IF(B${n},${calc},"")`)
    const rate = (letter: string, min: number) =>
      metric(letter, 'percent', scores.filter(v => v >= min).length / count, `COUNTIF(${range},">=${min}")/B${n}`)
    rows.push(row(n, [
      cell('A' + n, body, name),
      cell('B' + n, body, count, `COUNT(${range})`),
      cell('C' + n, body, m.rows.length - count, `${m.rows.length}-B${n}`),
      metric('D', 'average', sum(scores) / count, `AVERAGE(${range})`),
      metric('E', body, Math.max(...scores), `MAX(${range})`),
      metric('F', body, Math.min(...scores), `MIN(${range})`),
      rate('G', 60), rate('H', 85),
    ]))
  })
  return {
    name: '各科统计', title: title(m, '各科统计'), color: 'DB935C', widths, rows,
    fixedColumns: 1, fixedRows: 2, filter: `A2:H${rows.length + 1}`,
  }
}

function heatSheet(m: GradeSheet): Sheet {
  const widths = tableWidths(m)
  while (widths.length < 5) widths.push(18)
  const rows = [
    row(2, [...bands.map((label, i) => cell(column(i + 1) + 2, bandStyles[i], label)), cell('E2', 'note', '空白为未录入')], 30),
    heading(3, ['学号', '姓名', ...m.subjects]),
  ]
  m.rows.forEach((student, i) => {
    const n = i + 4
    const linkText = (letter: string, style: Style, text: string) => {
      const ref = `'成绩表'!${letter}${n - 1}`
      return cell(letter + n, style, text, `IF(${ref}="","",${ref})`)
    }
    const cells = student.scores.map((score, j) => {
      const col = column(j + 3)
      const ref = `'成绩表'!${col}${n - 1}`
      const color = score === null ? 'body' : bandStyles[score < 60 ? 0 : score < 75 ? 1 : score < 90 ? 2 : 3]
      return cell(col + n, color, score, `IF(ISNUMBER(${ref}),${ref},"")`)
    })
    rows.push(row(n, [linkText('A', 'id', student.studentNo), linkText('B', 'body', student.name), ...cells]))
  })
  // Static fills work in simple viewers, dynamic rules recolor the linked cells after Excel edits.
  const rules = ['AND(ISNUMBER(C4),C4<60)', 'AND(ISNUMBER(C4),C4>=60,C4<75)',
    'AND(ISNUMBER(C4),C4>=75,C4<90)', 'AND(ISNUMBER(C4),C4>=90)', 'NOT(ISNUMBER(C4))']
    .map((f, i) => `<cfRule type="expression" dxfId="${i}" priority="${i + 1}" stopIfTrue="1"><formula>${escapeXml(f)}</formula></cfRule>`)
  const range = `C4:${column(m.subjects.length + 2)}${m.rows.length + 3}`
  return {
    name: '成绩热力图', title: title(m, '成绩热力图'), color: '62BFA3', widths, rows,
    fixedColumns: 2, fixedRows: 3,
    afterMerge: m.rows.length ? `<conditionalFormatting sqref="${range}">${rules.join('')}</conditionalFormatting>` : '',
  }
}

function relationships(items: [string, string][]) {
  const rels = items.map(([type, path], i) =>
    `<Relationship Id="rId${i + 1}" Type="${office}/${type}" Target="${path}"/>`)
  return `<Relationships xmlns="${part}">${rels.join('')}</Relationships>`
}

export async function gradeWorkbook(model: GradeSheet, template = false): Promise<Blob> {
  if (!model.subjects.length) throw Error('请选择至少一门科目。')
  if (model.subjects.length + 5 > 16384 || model.rows.length + 3 > 1048576) throw Error('数据超过 Excel 表格大小限制。')
  if (!template && model.rows.some(r => r.scores.length !== model.subjects.length ||
    r.scores.some(v => v !== null && (!Number.isFinite(v) || v < 0 || v > 100)))) {
    throw Error('科目与成绩不匹配，或分数超出了 0 至 100 的范围。')
  }
  const sheets = [scoresSheet(model, template)]
  if (!template) sheets.push(statsSheet(model), heatSheet(model))
  const zip = new JSZip()
  const add = (path: string, xml: string) => zip.file(path, declaration + xml, { createFolders: false })
  const overrides = sheets.map((_, i) =>
    `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="${mime}.worksheet+xml"/>`)
  add('[Content_Types].xml', `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
    <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
    <Default Extension="xml" ContentType="application/xml"/>
    <Override PartName="/xl/workbook.xml" ContentType="${mime}.sheet.main+xml"/>
    <Override PartName="/xl/styles.xml" ContentType="${mime}.styles+xml"/>
    ${overrides.join('')}
  </Types>`)
  add('_rels/.rels', relationships([['officeDocument', 'xl/workbook.xml']]))
  const names = sheets.map((s, i) => `<sheet name="${s.name}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`)
  const titles = sheets.map((s, i) =>
    `<definedName name="_xlnm.Print_Titles" localSheetId="${i}">'${s.name}'!$1:$${s.fixedRows}</definedName>`)
  add('xl/workbook.xml', `<workbook xmlns="${main}" xmlns:r="${office}">
    <bookViews><workbookView activeTab="0"/></bookViews>
    <sheets>${names.join('')}</sheets><definedNames>${titles.join('')}</definedNames>
    <calcPr calcId="0" calcMode="auto" fullCalcOnLoad="1"/>
  </workbook>`)
  const refs: [string, string][] = sheets.map((_, i) => ['worksheet', `worksheets/sheet${i + 1}.xml`])
  refs.push(['styles', 'styles.xml'])
  add('xl/_rels/workbook.xml.rels', relationships(refs))
  add('xl/styles.xml', styleSheet())
  sheets.forEach((s, i) => add(`xl/worksheets/sheet${i + 1}.xml`, sheetXml(s)))
  return zip.generateAsync({ type: 'blob', mimeType: mime + '.sheet', compression: 'DEFLATE', compressionOptions: { level: 4 } })
}
