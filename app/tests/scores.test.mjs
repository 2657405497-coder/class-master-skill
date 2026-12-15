import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { tmpdir } from 'node:os'
import { createRequire } from 'node:module'
import { mkdtempSync, writeFileSync, existsSync, rmSync, readFileSync } from 'node:fs'

const require = createRequire(import.meta.url)
const x = require('xlsx')
const tmp = mkdtempSync(join(tmpdir(), 'class-scores-'))
after(() => rmSync(tmp, { recursive: true, force: true }))
const cli = process.env.SCORES_CLI || join(tmp, 'scores.cjs')
if (!process.env.SCORES_CLI) {
  require('esbuild').buildSync({
    entryPoints: [fileURLToPath(new URL('../scores.ts', import.meta.url))],
    bundle: true, platform: 'node', format: 'cjs', target: 'node22', outfile: cli,
  })
}
const run = (...args) => spawnSync(process.execPath, [cli, ...args], { encoding: 'utf8' })
function source(name, data, cover = false) {
  const b = x.utils.book_new()
  if (cover) x.utils.book_append_sheet(b, x.utils.aoa_to_sheet([['封面']]), '封面')
  x.utils.book_append_sheet(b, x.utils.aoa_to_sheet(data), '成绩')
  const input = join(tmp, name)
  x.writeFile(b, input)
  return input
}

test('score CLI keeps zero, absences, identity strings and cached formulas, skips aggregates', () => {
  const input = source('示例.xlsx', [
    ['模拟考试'], ['学号', '姓名', '语文', '数学', '总分'],
    ['001', '演示甲', 0, 100, 100], ['002', '演示乙', '缺考', { t:'n', f:'35*2', v:70 }, 70],
    ['003', '演示丙', 99], ['平均分', '', 49.5, 85],
  ])
  const out = join(tmp, 'report.xlsx')
  const r = run(input, out, '--class', '演示班', '--exam', '月考')
  assert.equal(r.status, 0, r.stderr)
  assert.deepEqual(JSON.parse(r.stdout), {students:3, subjects:2, scores:4, absent:1, blanks:1, cachedFormulas:true})
  const { SheetNames, Sheets } = x.readFile(out)
  assert.deepEqual(SheetNames, ['成绩表', '各科统计', '成绩热力图'])
  assert.match(Sheets.成绩表.A1.v, /演示班.*月考/)
  assert.equal(Sheets.成绩表.A3.v, '001')
  assert.equal(Sheets.成绩表.G3.v, 1)
  assert.equal(Sheets.成绩表.G4.v, '')
  assert.equal(Sheets.成绩热力图.C4.v, 0)
  assert.equal(Sheets.各科统计.D3.v, 49.5)
  const before = readFileSync(out)
  assert.notEqual(run(input, out).status, 0)
  assert.deepEqual(readFileSync(out), before)
})

test('score CLI selects one visible sheet of a legacy workbook and pivots long records', () => {
  const input = source('示例.xls', [
    ['学号', '姓名', '科目', '成绩'], ['01', '演示甲', '语文', 88], ['01', '演示甲', '数学', 76],
  ], true)
  const out = join(tmp, 'selected.xlsx')
  assert.deepEqual(JSON.parse(run(input, '--list-sheets').stdout), ['封面','成绩'])
  assert.notEqual(run(input, out).status, 0)
  assert.notEqual(run(input, out, '--sheet', '错误').status, 0)
  const r = run(input, out, '--sheet', '成绩')
  assert.equal(r.status, 0, r.stderr)
  assert.equal(x.readFile(out).Sheets.成绩表.E3.v, 164)
})

test('score CLI rejects duplicate and inconsistent identities, conflicting scores, invalid data and corrupt inputs', () => {
  const out = join(tmp, 'invalid.xlsx')
  const head = ['学号', '姓名', '语文']
  for (const rows of [
    [head, ['001', '演示甲', 60], ['001', '演示甲', 80]],
    [head, ['001', '演示甲', 60], ['', '演示甲', 80]],
    [head, ['001', '演示甲', 110]],
    [['姓名', '语文'], ['演示甲', 60], ['演示甲', 80]],
    [['姓名', '语文', '语文成绩'], ['演示甲', 60, 80]],
    [['姓名', '语文（150分）'], ['演示甲', 95]],
    [['学号', '姓名', '科目', '成绩'], ['01', '演示甲', '语文', 88], ['01', '演示乙', '数学', 76]],
    [['学号', '姓名', '科目', '成绩'], ['01', '演示甲', '语文', 88], ['01', '演示甲', '语文', 76]],
  ]) {
    const r = run(source('invalid-input.xlsx', rows), out)
    assert.notEqual(r.status, 0)
    assert.doesNotMatch(r.stdout + r.stderr, /演示甲/)
    assert.equal(existsSync(out), false)
  }
  const broken = join(tmp, 'corrupt.xlsx')
  writeFileSync(broken, 'invalid')
  assert.notEqual(run(broken, out).status, 0)
  assert.equal(existsSync(out), false)
})

test('reject mixed classes or exams before writing any file',()=>{
 for(const k of ['班级','考试名称']){
   const input=source(k+'.xlsx', [['学号',k,'语文'],['A','甲',80],['B','乙',85]])
   const output=join(tmp,k+'输出.xlsx')
   const result=run(input,output)
   assert.notEqual(result.status,0)
   assert.match(result.stderr,/多个班级或考试/)
   assert.equal(existsSync(output),false)
 }
})
