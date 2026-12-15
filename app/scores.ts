import { readFileSync, statSync, writeFileSync } from 'node:fs'
import { parseArgs } from 'node:util'
import { parseScores } from './src/lib/readScores'
import { detectLayout, scoreCells as cell } from './src/lib/gradeImport'
import { gradeWorkbook } from './src/lib/gradeExport'

const usage = [
  'node scores.cjs 输入.xlsx 输出.xlsx [--sheet 工作表名] [--exam 考试名] [--class 班名]',
  'node scores.cjs 输入.xlsx --list-sheets   只列出可见非空工作表，不写文件。',
  '输入支持 .xlsx 和 .xls，最大 20 MB。多张可见非空工作表时请指定 --sheet。',
  '每个文件只处理一次考试的一个班。表头需有学号或姓名，各科各占一列，或使用科目和成绩两列。',
  '仅支持百分制。零分保留，缺考、空白不计分。公式使用已保存的结果。输出必须为新文件。',
].join('\n')

class ReportError extends Error {}
function ensure(ok: unknown, message: string): asserts ok {
  if (!ok) throw new ReportError(message)
}

function args() {
  try {
    return parseArgs({
      allowPositionals: true,
      options: {
        sheet: { type: 'string' }, exam: { type: 'string' }, class: { type: 'string' },
        help: { type: 'boolean', short: 'h' }, 'list-sheets': { type:'boolean' },
      },
      tokens: true,
    })
  } catch { throw new ReportError(usage) }
}

type Pupil = { name: string; studentNo: string; scores: Map<string, number | null> }
function report(rows: string[][]) {
  const layout = detectLayout(rows)
  const { header, name, no, longSubject, longScore } = layout
  ensure(header >= 0, '请将学号或姓名与各科名称放在同一表头行。')
  const head = rows[header]
  ensure(head.filter(cell.isNo).length <= 1 && head.filter(cell.isName).length <= 1,
    '有多列学号、考号或姓名，请仅保留一组标识。')
  const selected = layout.subjects.filter(s => s.enabled)
  const long = longSubject >= 0
  const subjectCols = head.filter(cell.isSubject).length
  const scoreCols = head.filter(cell.isScore).length
  ensure(long ? subjectCols === 1 && scoreCols === 1 && !head.some(v => cell.useful(v)) :
    selected.length && !scoreCols && !subjectCols,
    '请使用各科列名（如语文、数学），或只用一对“科目”“成绩”列。')
  const subjects = new Map<string, string>()
  const people = new Map<string, Pupil>()
  const addSubject = (label: string, line: number) => {
    const key = cell.compact(label)
    ensure(cell.useful(label) && !/(?:满分[:：]?\s*\d+|\(\s*\d+\s*分?\s*\)$)/u.test(label),
      '第 ' + line + ' 行的科目缺失、无效或满分有误，请核对百分制。')
    ensure(long || !subjects.has(key), '出现同名科目列，请核对。')
    if (!subjects.has(key)) subjects.set(key, label)
    return key
  }
  for (const s of selected) addSubject(s.subject, header + 1)
  let entered = 0, absent = 0
  const groups = head.flatMap((v,i) => /^(班级|班别|班号|行政班|考试|考试名称|考试批次|考次|考期|批次|CLASS)$/u.test(cell.compact(v)) ? [{i, seen:new Set<string>()}] : [])
  const namesWithoutId = new Set<string>()
  const namesWithId = new Set<string>()
  for (let i = header + 1; i < rows.length; i++) {
    const data = rows[i]
    if (!data.some(v => cell.clean(v))) continue
    const who = cell.clean(data[name])
    const studentNo = cell.clean(data[no])
    if (cell.isSummary(who) || cell.isSummary(studentNo)) continue
    for (const {i: column, seen} of groups) {
      const group = cell.compact(data[column])
      if (group) seen.add(group)
      ensure(seen.size <= 1, '发现多个班级或考试，请先按班级和考试拆分。')
    }
    const at = '第 ' + (i + 1) + ' 行'
    ensure(!cell.isName(who) && !cell.isNo(studentNo), at + '出现新的表头，请拆分为每个班级、每次考试一张表。')
    ensure((studentNo || who) && !studentNo.startsWith('#') && !who.startsWith('#'), at + '缺少有效学号或姓名。')
    ensure(!data.some((v, j) => cell.clean(v) && !cell.clean(head[j])), at + '有数据列缺少表头。')
    const norm = cell.compact(who)
    if (norm) {
      const [group, other] = studentNo ? [namesWithId, namesWithoutId] : [namesWithoutId, namesWithId]
      ensure(!other.has(norm), at + '与其他行同名且有学号缺失，请补全学号。')
      group.add(norm)
    }
    const id = studentNo ? 'id:' + cell.schoolNo(studentNo) : 'name:' + norm
    const person = people.get(id) ?? { name: who, studentNo, scores: new Map() }
    ensure(!people.has(id) || long, at + '的学号或姓名重复，重名时请提供唯一学号。')
    ensure(cell.compact(person.name) === norm, at + '的学号与其他行姓名不一致。')
    people.set(id, person)
    const scores = long ? [{ col: longScore, subject: addSubject(cell.subjectLabel(data[longSubject]), i + 1) }] : selected
    for (const { col, subject } of scores) {
      const key = cell.compact(subject)
      ensure(!person.scores.has(key), at + '存在重复或冲突的学生科目记录。')
      const v = cell.parseScore(data[col])
      ensure(v !== 'error', at + '第 ' + (col + 1) + ' 列成绩无效，请核对 0 至 100 分或保存公式结果。')
      if (typeof v === 'number') entered++
      if (v === 'absent') absent++
      person.scores.set(key, typeof v === 'number' ? v : null)
    }
  }
  ensure(entered, '没有找到有效分数。')
  const total = subjects.size * people.size
  ensure(total <= 100000 && subjects.size <= 512, '统计表过大，请按班级拆分。')
  return {
    subjects: [...subjects.values()],
    rows: [...people.values()].map(p => ({
      name: p.name, studentNo: p.studentNo,
      scores: Array.from(subjects.keys(), key => p.scores.get(key) ?? null),
    })),
    counts: { students: people.size, subjects: subjects.size, scores: entered, absent, blanks: total - entered - absent },
  }
}

async function run() {
  const { values, positionals, tokens } = args()
  if (values.help) return console.log(usage)
  const options = tokens.filter(t => t.kind === 'option').map(t => t.name)
  const [input, output] = positionals
  const list = !!values['list-sheets']
  ensure(list ? positionals.length===1 && options.length===1 && /\.xlsx?$/i.test(input) :
    positionals.length === 2 && options.length === new Set(options).size &&
    Object.values(values).every(v => typeof v === 'string' && v.trim()) &&
    /\.xlsx?$/i.test(input) && /\.xlsx$/i.test(output), usage)
  const info = statSync(input)
  ensure(info.isFile() && info.size <= 20 * 1024 * 1024, '请选择 20 MB 以内的 Excel 工作簿。')
  const bytes = readFileSync(input)
  const sheets = (() => {
    try { return parseScores(new Uint8Array(bytes).buffer) }
    catch { throw new ReportError('无法读取工作簿，请检查是否加密、损坏、工作表过大或缺少可见数据。') }
  })()
  if (list) return console.log(JSON.stringify(sheets.map(s=>s.name)))
  ensure(values.sheet || sheets.length === 1, '存在多张非空工作表，可用 --list-sheets 查看表名，再用 --sheet 指定一张。')
  const sheet = values.sheet ? sheets.find(s => s.name === values.sheet) : sheets[0]
  ensure(sheet, '找不到指定的可见非空工作表，请核对 --sheet。')
  const { counts, rows, subjects } = report(sheet.rows)
  const file = await gradeWorkbook({ className: values.class ?? '', exam: values.exam ?? '考试成绩', rows, subjects })
  writeFileSync(output, new Uint8Array(await file.arrayBuffer()), { flag: 'wx', mode: 0o600 })
  console.log(JSON.stringify({ ...counts, cachedFormulas: sheet.formulas }))
}

run().catch(e => {
  const message = e instanceof ReportError ? e.message :
    e.code === 'EEXIST' ? '输出文件已存在，请指定新的文件名。' : '处理失败，请检查工作簿、文件路径及读写权限。'
  console.error(message)
  process.exitCode = 1
})
