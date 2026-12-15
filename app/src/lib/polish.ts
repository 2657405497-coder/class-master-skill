/** 离线句式整理。只改可辨认的班务表达，不推测原因、处理结果或行动主体。 */
export type PolishStyle = 'record' | 'brief' | 'friendly'

const protectedText = /“[^”]*”|‘[^’]*’|「[^」]*」|『[^』]*』|《[^》]*》|【[^】]*】|"[^"]*"|'[^'\r\n]*'|\x60[^\x60]*\x60|https?:\/\/[^\s，。；！？]+|\[[^\]\r\n]*\]/gu
const proseLabel = /^(?:(?:谈话|沟通|班会|会议|活动|联系|工作|教育|走访|家访|检查|督查|总结|谈心|交流|记录|事件|处理|主要|具体|基本|后续|跟进|改进|落实|整改|补充|本班|下步|下一步|本周|下周|学期|本学期|本次|本月|开展|计划|情况|学生|家长|教师)*(?:内容|措施|记录|情况|摘要|反馈|说明|建议|要点|小结|总结|计划|安排|重点|问题|要求|经过|结果|成效|过程|进展|跟进|提醒|打算|行动|表现|意见|事项|效果)|原因及效果|联系情况及效果|事情经过描述|存在的问题|存在问题|改进方向|改进办法|处理意见|启示|备注)$/
const prefix = /^([ \u3000]*(?:(?:[0-9０-９]{1,3}[、)）]|[0-9]{1,3}\.(?!\d)|[一二三四五六七八九十]+、|[（(][一二三四五六七八九十0-9]+[）)]|[-•*])[ \u3000]*)?)(.*?)([ \u3000]*)$/u
const punctuation = /[，。！；：？、,.!?;:…—）】》]$/u
const factNumbers = /[0-9０-９]+(?:[.:/％%+-][0-9０-９]+)*/g

// The captured participant is copied verbatim. Never guess who the parent or teacher was.
const participant = String.raw`([\p{Script=Han}A-Za-z·]{1,12}?)`
// “说了下周的安排”中的“下”属于“下周”，仅在确定的口语宾语前或句尾才缩写。
const filler = '(?:一下|下(?=[，。；！？、]|$|最近|学生|孩子|上课|班级|本周|近期|他|她|宿舍|全班|安全|家长|问题|作业|这几天|当时|具体|情况))'
const withPerson = '(?:跟|与|(?:(?<!\\p{Script=Han})|(?<=今天|昨天|明天|下午|上午|中午|晚上|课后|放学后|我|准备|计划|打算|再|已经|还没|没有|也|又|并|继续|主动|老师|同学|他|她|周|日|点))和)'
const chat = new RegExp('(?:找|' + withPerson + ')' + participant + '(?:聊了聊|谈了谈|[聊谈]了' + filler + '|谈了话|谈了个话)', 'gu')
const discuss = new RegExp(withPerson + participant + '(?:沟通|交流)了' + filler, 'gu')
const call = new RegExp('给' + participant + '打了个?电话', 'gu')
const consult = new RegExp('(?:找|跟|向)' + participant + '(?:问了问|了解了' + filler + ')', 'gu')
const revisit = new RegExp('(?:找|' + withPerson + ')' + participant + '(?:聊一聊|谈一谈|聊聊|谈谈|[聊谈]' + filler + ')', 'gu')
const explain = new RegExp('(?:向|' + withPerson + ')' + participant + '(?:说了说|讲了讲|[说讲]了' + filler + ')', 'gu')
const instruct = new RegExp('(?:向|' + withPerson + ')' + participant + '(?:说|讲)一下(?=上课|学生|班级|下周|本周|学校|考试|住宿|宿舍|寝室|作业|交通|校园|消防|安全|假期|实训|最近|近期|纪律)', 'gu')
const lightVerb = new RegExp('(了解|询问|核对|检查|查看|沟通|确认|提醒|讨论|强调|分析|梳理|总结|安排)了' + filler + '(?=\\p{Script=Han})', 'gu')
const atEnd = (rest: string) => /^(?:[，。；！？、]|$)/u.test(rest)
const formalEnd = (tail: string, brief: boolean) => atEnd(tail) ? (brief ? '交谈' : '进行了交谈') : '交流了'

function dialogue(text: string, brief: boolean) {
  return text
    .replace(call, (_, who) => '致电' + who)
    .replace(chat, (match, who, offset, source) =>
      '与' + who + formalEnd(source.slice(offset + match.length), brief))
    .replace(discuss, (match, who, offset, source) => {
      const verb = match.includes('交流') ? '交流' : '沟通'
      const end = atEnd(source.slice(offset + match.length))
      return '与' + who + (end ? (brief ? verb : '进行了' + verb) : verb + '了')
    })
    .replace(consult, (match, who, offset, source) => {
      if (atEnd(source.slice(offset + match.length))) return match
      return '向' + who + (match.includes('问了问') ? '询问了' : '了解了')
    })
    .replace(revisit, (match, who, offset, source) => '与' + who + (atEnd(source.slice(offset + match.length)) ? '交谈' : '交流'))
    .replace(explain, (match, who, offset, source) =>
      atEnd(source.slice(offset + match.length)) ? match : '向' + who + '说明了')
    .replace(instruct, '向$1说明')
    .replace(/(跟|(?<!\p{Script=Han})和)(家长|家里人|任课老师|任课教师|班干部|班长|同学们|学生们?|老师|他|她|孩子)(?=沟通|联系|交流|谈话|商量|核实|确认|讨论|约定)/gu, '与$2')
    .replace(/(家长|家属|班长|老师|学生|他|她|孩子|同学)(?:反馈说|表示说|说)(?=自己|孩子|最近|这几天|目前|明天|今天|昨天|平时|回去|会|愿意|可能|家里|晚上|已经|还没|没睡好|压力|作业|上课|有点|不太)/gu, '$1表示')
    .replace(/通过微信(?:跟|和)([^，。；！？\s]{1,10})(?=沟通|联系)/gu, '通过微信与$1')
    .replace(lightVerb, '$1了')
    .replace(/(给[^，。；！？\s]{1,10}打电话|致电[^，。；！？\s]{1,10})(?:说了下|说了一下)(?=孩子|近期|学生|最近|学校|这几天)/gu, '$1，说明了')
}

function school(text: string, brief: boolean) {
  return dialogue(text, brief)
    .replace(/(?<![召离公避展分])开了(一个|个)?((?:安全教育|主题|班干部|班级|期末|新学期|开学|防溺水|交通安全|消防安全|诚信教育|心理健康|期中)?(?:主题)?班会|班干部会议|家长会)/gu,
      (_, count, meeting) => '召开了' + (count === '一个' ? '一次' : '') + meeting)
    .replace(/(?<![召离公避展分])开个?(?=(?:主题)?班会|班干部会议|家长会)/gu, '召开')
    .replace(/(准备|计划|下周|本周|明天|近期|接下来)去((?:男生|女生)?(?:宿舍|寝室))看(?:一看|看|一下)(?=[，。！？；]|$)/gu, '$1走访$2')
    .replace(/(?:讲了讲|讲了一下|讲了下|说了一下|说了下)(?=(?:上课|学生|班级|下周|本周|学校|考试|住宿|宿舍|寝室|作业|交通|校园|消防|安全|假期|放假|防溺水|实训|最近|近期|纪律))/gu, '说明了')
    .replace(/(?:去|到)了?([0-9０-９A-Za-z楼栋号室层男女生-]{0,16}(?:宿舍|寝室))看了(?:看|一下|下)(?=卫生|内务|安全|用电|住宿)/gu, '查看了$1')
    .replace(/(?:去|到)了?([0-9０-９A-Za-z楼栋号室层男女生-]{0,16}(?:宿舍|寝室))看了(?:看|一下|下)(?=[，。；！？]|$)/gu, '走访了$1')
    .replace(/卫生搞得不太好/gu, '卫生状况不太理想')
    .replace(/(地面|桌面|宿舍|寝室|教室|床铺)有点乱/gu, '$1略显凌乱')
    .replace(/(?:东西|物品)摆(?:的|得)有点乱/gu, '物品摆放略显凌乱')
    .replace(/(被子|被褥)(?:还没|还没有)叠好/gu, '$1尚未叠好')
    .replace(/(被子|被褥)没(?:有)?叠/gu, '$1未叠')
    .replace(/(作业|材料|表格|回执|报告)(?:还没|还没有)交(?:上来)?(?!齐|完|给|到|代|接|钱|费|付)/gu, '$1尚未提交')
    .replace(/(还没|还没有|没有|没)交(?:上来)?(作业|回执|材料|表格|报告)/gu,
      (_, neg, what) => (neg.startsWith('还') ? '尚未' : '未') + '提交' + what)
    .replace(/(作业|回执|材料|表格|报告)没(?:有)?交(?:上来)?(?!齐|完|给|到|代|接|钱|费|付)/gu, '$1未提交')
    .replace(/上课(?:的时候|时)?(?:老是|老)(?=走神|说话|迟到|睡觉|讲话|玩手机|开小差)/gu, '上课时经常')
    .replace(/上课(?:的时候|时)?不太专心/gu, '上课时注意力不太集中')
    .replace(/上课(?:的时候|时)?不太认真听讲/gu, '上课时听讲不太认真')
    .replace(/上课(?:的时候|时)?(经常|总是|偶尔|有时)?开小差/gu, '上课时$1分心')
    .replace(/(作业|课堂表现|纪律|出勤|班风|卫生|学习状态|情况|表现)(?:总体|整体)?还不错(?=[，。；！？]|$)/gu,
      match => match.slice(0, -3) + '尚好')
    .replace(/(纪律|班风|卫生|学习状态|情况|成绩|表现)比以前好了(?:一些|一点)/gu, '$1比以前略有改善')
    .replace(/(纪律|班风|卫生|情况|学习状态|表现)比以前好多了/gu, '$1比以前明显好转')
    .replace(/这(?:个)?学期(?=，|我|本班|我们|班|同学|学生|全班|的|计划|重点|打算|准备|共|一共|主要|工作|开|召开|组织|还有|有|以来|要|将|已经|已|总体)/gu, '本学期')
    .replace(/我们班(?!主任|长|干部|级|会|组|的老师)/gu, '我班')
    .replace(/(?<!没|不|有|的)打算(?=下|明|这|今|周|每|再|继续|先|多|找|与|跟|和|在|从|把|开|召|组织|安排|加强|重点|做好|开展)/gu, '计划')
    .replace(/(?:总的来说|总的来看|总体来说)，/gu, brief ? '' : '总体来看，')
    .replace(/(安排|提醒|要求|通知|请)(大家|同学们|学生们?|他|她|他们|她们|家长)赶紧/gu, '$1$2尽快')
    .replace(/(老师|同学|家长|学生|孩子|他|她)反映说/gu, '$1反映')
    .replace(/(下周|明天|后续|接下来)(?:再去|再来)看(?:一看|看|一下)(?=情况|进展|效果|整改情况)/gu, '$1再查看')
}

function friendly(text: string) {
  return text
    .replace(/(家长|家长朋友|爸爸|妈妈)你好(?=[，。！？]|$)/gu, '$1您好')
    .replace(/(?:你家孩子|你家小孩|你的孩子)/gu, '您家孩子')
    .replace(/(^|[，。；！？])(?:麻烦|请)你(?=帮|多|看|抽|提醒|协助|督促|注意|留意|和|跟|在|尽快|及时|到|把|让|转告|配合|回复)/gu, '$1请您')
    .replace(/(^|[，。；！？])(?:麻烦|请)?(?:你|您)?(?:好好)?管管(?:你家|您家)?孩子/gu, '$1请您多督促孩子')
    .replace(/(^|[，。；！？])(?:你|您)赶紧(?=来|到|把|看|提醒|联系|让|回|过来|督促|处理|帮助|问|跟|和)/gu, '$1请您尽快')
    .replace(/(^|[，。；！？])(?:你|您)(?=提醒一下|提醒孩子|督促孩子|帮忙|多关注|抽空|有空|回去跟|回家后|看看|看一下|问问|多留意)/gu, '$1请您')
    .replace(/(^|[，。；！？])(?:麻烦家长|请家长)赶紧/gu, '$1请家长尽快')
    .replace(/(^|[，。；！？])(?:赶紧|抓紧时间)(?=提醒|督促|把|让|跟孩子|过来|联系|回复)/gu, '$1请尽快')
    .replace(/(请您|请家长|麻烦您|麻烦家长)(?:帮忙)?催催(他|她|孩子)/gu, '$1提醒一下$2')
    .replace(/(请您|请家长|麻烦您|麻烦家长|孩子|他|她)赶紧/gu, '$1尽快')
    .replace(/(孩子|他|她)上课(?:的时候|时)?(?:老是|老)(?=走神|说话|迟到|睡觉|讲话|玩手机|开小差)/gu, '$1上课时经常')
    .replace(/(作业|回执|材料)(?:还没|还没有)交(?:上来)?(?=[，。！？；]|$)/gu, '$1还没有交')
    .replace(/(希望|麻烦|辛苦|请)你(?=多|提醒|督促|抽空|有空|关注|留意|帮忙|转告|配合)/gu, '$1您')
    .replace(/(^|[，。；！？])你(?=一定要|必须|务必|不要|不能|需要|可以)/gu, '$1您')
    .replace(/(孩子|他|她)作业没(?:有)?交(?=[，。！？；]|$)/gu, '$1没有交作业')
}

function concise(text: string) {
  return text
    .replace(/(与[^，。；！？\s]{1,12})进行了(沟通|交流|交谈|讨论|联系|核对)(?=[，。；！？]|$)/gu, '$1$2')
    .replace(/(?<![针反面应])对([^，。；！？\s]{1,12})进行了(检查|核实|核对|梳理|总结|分析|讨论)(?=[，。；！？]|$)/gu, '$2了$1')
    .replace(/(目前|现在)(?:来说|来讲)，/gu, '$1，')
    .replace(/(本学期|本月|本周|全班)一共(?=\s*[0-9一二三四五六七八九十两])/gu, '$1共')
    .replace(/(主要任务|工作重点|目标)就是/gu, '$1是')
    .replace(/(下一步|后续)继续做好(家校沟通|考勤管理|宿舍管理)工作/gu, '$1继续做好$2')
}

function prose(original: string, style: PolishStyle) {
  if (!original || !/\p{Script=Han}/u.test(original) || /^[>＃#]|(?:签字|签名|填表人|制表人|记录人|时间|日期|主持人|班级|学号|姓名|家长电话|地点|联系电话)[：:]|_{2,}/u.test(original)) return original
  if (/^(?:[（(].+[）)]|.{1,25}(?:登记表|一览表|工作总结|工作计划|班会记录|联系记录|谈话记录|会议记录|记录表|责任书|情况汇总表)|关于.+(?:通知|报告|说明|函|请示))$/u.test(original)) return original
  const parts = prefix.exec(original)
  if (!parts) return original
  const [, indent, body, trail] = parts
  const label = /^([^，。！？；：:、\s\d]{1,16})[：:][ \u3000]*/u.exec(body)
  if (label && !proseLabel.test(label[1])) return original
  const start = label?.[0] ?? ''
  const input = body.slice(start.length)
  if (!input || /^[\uE000\d\uE001\s]+$/u.test(input)) return original
  let next = input
    .replace(/(?<=[\p{Script=Han}，。！？；\uE001])[,;!?][ \u3000]*/gu, mark =>
      ({ ',':'，', ';':'；', '!':'！', '?':'？' })[mark[0]] || mark)
    .replace(/(?<=\p{Script=Han})\.(?=\s*$)/gu, '。')
    .replace(/，{2,}/gu, '，')
    .replace(/^(?:嗯+|呃+|那个|就是说|怎么说呢)[，、]\s*(?=.)/u, '')
  next = style === 'friendly' ? friendly(next) : school(next, style === 'brief')
  if (style === 'brief') next = concise(next)
  if (!next || next === input) return original
  if (!punctuation.test(next) && !/[\uE001~～]$/u.test(next)) next += '。'
  if (JSON.stringify(input.match(factNumbers)) !== JSON.stringify(next.match(factNumbers))) return original
  return indent + start + next + trail
}

function line(text: string, style: PolishStyle) {
  if (/[\t|]/.test(text) || /^\s*[>＃#]/.test(text) || /^(?:[^,，。]*[,，]){2,}[^,，。]*$/u.test(text) && /姓名[,，]|学号[,，]|班级[,，]/u.test(text)) return text
  if (text.includes('｜')) return text.split('｜').map(part => /[：:]/u.test(part) ? prose(part, style) : part).join('｜')
  return prose(text, style)
}

export function polish(text: string, style: PolishStyle = 'record'): string {
  if (!text || /[\uE000\uE001]/.test(text)) return text
  const spans: string[] = []
  const masked = text.replace(protectedText, block => block.replace(/[^\r\n]+/gu, part => '\uE000' + (spans.push(part) - 1) + '\uE001'))
  const result = masked.replace(/[^\r\n]+/gu, original => {
    if (/[“”‘’「」『』《》【】"]/.test(original)) return original
    let current = original
    // Avoid repeated edits on a second click, including when a phrase exposed a second rule.
    for (let i = 0; i < 4; i++) {
      const next = line(current, style)
      if (next === current) return next
      current = next
    }
    return original
  })
  return result.replace(/\uE000(\d+)\uE001/gu, (_, index) => spans[Number(index)])
}
