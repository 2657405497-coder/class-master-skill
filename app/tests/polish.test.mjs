import { test } from 'node:test'
import assert from 'node:assert/strict'
import { polish } from '../src/lib/polish.ts'

const cases = [
  ['谈话', '今天找李明谈了谈，了解了一下他最近的学习情况', '今天与李明进行了交谈，了解了他最近的学习情况。'],
  ['家校联系', '今天给王梅妈妈打了个电话，没打通，明天再联系。', '今天致电王梅妈妈，没打通，明天再联系。'],
  ['班会', '这学期开了个班会，跟大家说了一下宿舍卫生和安全问题。', '本学期召开了班会，向大家说明了宿舍卫生和安全问题。'],
  ['计划', '下周打算开个班会，跟同学们讲一下安全问题', '下周计划召开班会，向同学们说明安全问题。'],
  ['走访计划', '计划下周去宿舍看一看，跟学生讲一下寝室卫生。', '计划下周走访宿舍，向学生说明寝室卫生。'],
  ['保留次数', '今天开了一个主题班会。', '今天召开了一次主题班会。'],
  ['宿舍', '周五下午去了302宿舍看了看，东西摆得有点乱，被子没叠好。', '周五下午走访了302宿舍，物品摆放略显凌乱，被子未叠好。'],
  ['学期总结', '总的来说，这学期我们班纪律比以前好了一些，但还有3个人作业没交。', '总体来看，本学期我班纪律比以前略有改善，但还有3个人作业未提交。'],
  ['简练', '总的来说，今天与家长进行了沟通，2名学生尚未到校。', '今天与家长沟通，2名学生尚未到校。', 'brief'],
  ['家校语气', '家长你好,你家孩子作业还没交,你赶紧提醒他交一下', '家长您好，您家孩子作业还没有交，请您尽快提醒他交一下。', 'friendly'],
  ['保留义务', '你必须在18:30前回复，不能迟到。', '您必须在18:30前回复，不能迟到。', 'friendly'],
  ['不动姓名', '今天和李和平谈了谈。', '今天与李和平进行了交谈。'],
  ['时间边界', '跟家长沟通了下周的计划', '与家长沟通了下周的计划。'],
  ['引语', '今天跟张老师聊了聊，他说“先别催,下周再开班会”。', '今天与张老师进行了交谈，他说“先别催,下周再开班会”。'],
]
for (const [label, input, expected, style] of cases) {
  test(label, () => assert.equal(polish(input, style), expected))
}

test('保留表头、引用、编号、换行和缩进，仅处理指定的正文栏', () => {
  const input = '班会记录\r\n时间：2026-12-13｜地点：教室\r\n  内容：今天跟老师聊了聊  \r\n\r\n1. 今天开了个班会\r\n原话：我没交作业。\r\n备注：【待核实】\r\n'
  assert.equal(polish(input), input.replace('今天跟老师聊了聊', '今天与老师进行了交谈。').replace('今天开了个班会', '今天召开了班会。'))
  for (const text of ['姓名\t状态\t作业没交', '姓名,性别,班级,学号', '学生说：“今天开了个班会，\n跟家长沟通了一下。”', '《这学期的班会记录》', '关于开班会的几点通知', '今天与家长沟通。', '学生离开班会现场。', '']) {
    for (const style of ['record', 'brief', 'friendly']) assert.equal(polish(text, style), text)
  }
})

test('保留数字、否定、估计及未确认状态', () => {
  const source = '12月3日 17:40，跟家长沟通了一下，家长说可能有3人没交作业，约占7.5%，尚未核实，不能断定。'
  for (const style of ['record', 'brief', 'friendly']) {
    const result = polish(source, style)
    for (const word of ['12月3日 17:40', '可能', '3人', '约占7.5%', '尚未核实', '不能断定']) assert(result.includes(word))
    assert.match(result, /没交作业|未提交作业/)
  }
})

test('连续润色不会叠加请求语或标点', () => {
  for (const [, input] of cases) for (const style of ['record', 'brief', 'friendly']) {
    const once = polish(input, style)
    assert.equal(polish(once, style), once)
  }
})
