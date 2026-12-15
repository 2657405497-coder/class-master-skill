// 旧版以 class-teacher-skills 为灵感。分享版按本地记录独立生成建议，不使用外部引文库。
import type { AppData, Student } from './data'
import { defaultExam, gradeView } from './gradeView'

export interface StudentProfile {
  student: Student
  examName?: string
  avg: number | null
  rank: number | null
  total: number
  attRate: number | null
  absentCount: number
  conductNet: number
  conductPlus: number
  conductMinus: number
  failedSubjects: string[]
  goodSubjects: string[]
  hasContestAward: boolean
  hasGoodDeed: boolean
  needFocus: boolean
}

// 与成绩页共用缺考、并列名次和均分的计算方式。
export function buildProfiles(data: AppData): StudentProfile[] {
  const examName = defaultExam(data.grades)
  const roster = data.students.filter(student => student.status === '在读')
  const view = gradeView(roster, data.grades, examName)
  const focus = new Set(data.talks.filter(t => t.mood === '需关注').map(t => t.studentId))

  return view.rows.map(({ student, avg, rank, scores }) => {
    const marks = data.attendance.filter(entry => entry.studentId === student.id)
    const present = marks.filter(entry => ['出勤', '迟到', '早退'].includes(entry.status))
    const conduct = data.conduct.filter(entry => entry.studentId === student.id)
    const additions = conduct.filter(entry => entry.kind === '加分')
    const conductPlus = additions.reduce((sum, entry) => sum + entry.points, 0)
    const conductMinus = conduct.reduce((sum, entry) => entry.kind === '减分' ? sum + entry.points : sum, 0)
    const matching = (test: (score: number) => boolean) =>
      view.subjects.filter((_, index) => {
        const value = scores[index]
        return value != null && test(value)
      })

    return {
      student, examName, avg, rank,
      total: view.complete,
      attRate: marks.length ? Math.round(100 * present.length / marks.length) : null,
      absentCount: marks.filter(entry => entry.status === '旷课').length,
      conductNet: conductPlus - conductMinus,
      conductPlus, conductMinus,
      failedSubjects: matching(score => score < 60),
      goodSubjects: matching(score => score >= 85),
      hasContestAward: additions.some(entry => entry.category === '技能竞赛'),
      hasGoodDeed: additions.some(entry => entry.category === '好人好事'),
      needFocus: focus.has(student.id),
    }
  })
}

// 学期是存档键。成绩记录没有考试日期，不据此推断学生在哪个学期取得了进步。
export function genComment(profile: StudentProfile, term: string): string {
  const { goodSubjects, failedSubjects, examName } = profile
  const observations: string[] = []
  if (goodSubjects.length) {
    const courses = goodSubjects.slice(0, 2).join('、')
    observations.push(`${examName ? '在“' + examName + '”中，' : ''}你的${courses}成绩达到了 85 分或以上。`)
  }
  if (profile.hasGoodDeed) {
    observations.push('你做的好事记在了班级记录里，谢谢你对身边人的关心。')
  } else if (profile.hasContestAward) {
    observations.push('你在技能竞赛方面获得了加分，愿意和同学分享一次练习的心得吗？')
  } else if (profile.conductPlus > 0) {
    observations.push('班级记录里有你的加分，想一想，哪件事最值得坚持下去？')
  }

  let next: string
  if (failedSubjects.length) {
    next = `复习${failedSubjects[0]}时，先选一道没做对的题，标出卡住的那一步，带来和老师一起看看。`
  } else if (profile.absentCount > 0) {
    next = '可以找同学核对一下缺课时的笔记，挑出最需要补上的内容，和老师商量怎么安排。'
  } else if (profile.conductMinus > 0) {
    next = '我们可以一起回顾一次扣分的经过，想想下次遇到类似情况，你想试试哪种做法。'
  } else if (goodSubjects.length) {
    next = `试着把学${goodSubjects[0]}时最管用的一个方法写下来，再换一项任务试试看。`
  } else if (profile.avg != null) {
    next = '挑一道自己有把握的题，讲清楚每一步的理由。再换一道相似的题，看看能不能独立解答。'
  } else {
    const ideas = [
      '这周你想学会什么？选一件能在几天内完成的小事，试过之后，来和老师聊聊哪些地方顺利，哪些地方还需要帮忙。',
      '下次读完一篇文章，可以挑一句让你印象最深的话，说说为什么选它。老师很想听听你的想法。',
      '试试在每天放学前用一句话记下今天学会的内容。周五再翻一翻，选出最想和大家分享的一条。',
    ]
    const index = Array.from(profile.student.id + term).reduce((n, ch) => n + ch.charCodeAt(0), 0)
    next = ideas[index % ideas.length]
  }
  return observations.join('') + next
}
