import { test } from 'node:test'
import assert from 'node:assert/strict'
import JSZip from 'jszip'
import { gradeWorkbook } from '../src/lib/gradeExport.ts'

const exam = {
  className: '示范 & 班',
  exam: '测验 <A>',
  subjects: ['语文', '数学', '历史'],
  rows: [
    { name: '=1+1', studentNo: '0001', scores: [90, 80.25, 60] },
    { name: '同学乙', studentNo: '0002', scores: [80.25, 90, 60] },
    { name: '同学丙', studentNo: '0003', scores: [0, 75, 59.5] },
    { name: '同学丁', studentNo: '0004', scores: [90, null, null] },
    { name: '同学戊', studentNo: '0005', scores: [null, null, null] },
  ],
}

async function read(model = exam, template = false) {
  const file = await gradeWorkbook(model, template)
  assert.equal(file.type, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
  const zip = await JSZip.loadAsync(await file.arrayBuffer(), { checkCRC32: true })
  const sheets = [1, 2, 3].map(i => zip.file('xl/worksheets/sheet' + i + '.xml')?.async('string'))
  return Promise.all([zip.file('xl/workbook.xml').async('string'), zip.file('xl/styles.xml').async('string'), ...sheets])
}
function cached(xml, ref) {
  const start = xml.indexOf('<c r="' + ref + '"')
  assert.ok(start >= 0, ref)
  const el = xml.slice(start, xml.indexOf('</c>', start))
  return /<v>(.*?)<\/v>/.exec(el)?.[1] ?? ''
}

test('成绩表可回导，学号保留前导零，用户文本不作为公式执行', async () => {
  const [book, , sheet] = await read()
  assert.deepEqual([...book.matchAll(/<sheet name="(.*?)"/g)].map(m => m[1]), ['成绩表', '各科统计', '成绩热力图'])
  assert.match(sheet, /示范 &amp; 班.*测验 &lt;A&gt;/)
  assert.match(sheet, /<row r="2".*学号.*姓名.*语文.*数学.*历史.*总分.*平均分.*名次/)
  assert.match(sheet, /<c r="A3" [^>]*t="inlineStr"><is><t [^>]+>0001<\/t>/)
  assert.match(sheet, /<c r="B3" [^>]*t="inlineStr"><is><t [^>]+>=1\+1<\/t>/)
  assert.match(sheet, /topLeftCell="C3"[^>]+state="frozen"/)
  assert.match(sheet, /autoFilter ref="A2:H7"/)
})

test('全科才算总分和名次，并列后跳号，均分及及格率忽略空白但包含零分', async () => {
  const [, , sheet, stats] = await read()
  assert.equal(cached(sheet, 'F3'), '230.25')
  assert.deepEqual([3, 4, 5, 6, 7].map(n => cached(sheet, 'H' + n)), ['1', '1', '3', '', ''])
  assert.equal(cached(sheet, 'F6'), '')
  assert.equal(cached(sheet, 'G6'), '90')
  assert.equal(cached(sheet, 'G7'), '')
  assert.equal(cached(stats, 'B3'), '4')
  assert.equal(cached(stats, 'D3'), '65.0625')
  assert.equal(cached(stats, 'F3'), '0')
  assert.equal(cached(stats, 'G3'), '0.75')
  assert.equal(cached(stats, 'H3'), '0.5')
})

test('热力图联动成绩表，分档支持重算，零分不与未录入混淆', async () => {
  const [, styles, , , heat] = await read()
  assert.match(heat, /conditionalFormatting sqref="C4:E8"/)
  for (const rgb of ['F9D4C9', 'FBE8B6', 'CDE8E2', '82C9AF']) assert.ok(styles.includes('FF' + rgb))
  assert.match(heat, /ISNUMBER\('成绩表'!C5\)/)
  assert.equal(cached(heat, 'C6'), '0')
  assert.equal(cached(heat, 'D4'), '80.25')
  assert.equal(cached(heat, 'E7'), '')
})

test('模板仅保留名册和科目，不携带已有分数，支持 Z 列以后并校验百分制', async () => {
  const [book, , sheet, stats] = await read({ ...exam, subjects: Array.from({ length: 26 }, (_, i) => '科目' + i) }, true)
  assert.match(book, /sheet name="成绩录入"/)
  assert.equal(stats, undefined)
  assert.doesNotMatch(sheet, /<v>|<f>|总分|名次|80\.25/)
  assert.match(sheet, /sqref="C3:AB7"/)
  assert.match(sheet, /<formula1>0<\/formula1><formula2>100<\/formula2>/)
  assert.match(sheet, /<c r="AB7"/)
})

test('空名册可生成无数据表，异常分数或列数不匹配时停止导出', async () => {
  const [, , , stats] = await read({ ...exam, rows: [] })
  assert.equal(cached(stats, 'B3'), '0')
  assert.doesNotMatch(stats, /NaN|Infinity/)
  for (const scores of [[60], [60, 90, NaN], [60, 90, 101]]) {
    await assert.rejects(gradeWorkbook({ ...exam, rows: [{ ...exam.rows[0], scores }] }))
  }
})
