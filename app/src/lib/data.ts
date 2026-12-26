// ============ 数据类型定义 ============

export interface Student {
  id: string
  name: string
  gender: '男' | '女' | ''
  studentNo: string
  sourceClass?: string
  major?: string
  admissionYear?: string
  admissionSeason?: string
  level?: string
  duration?: string
  priorEducation?: string
  graduationSchool?: string
  birthDate?: string
  ethnicity?: string
  interests?: string
  schoolNo?: string // 学籍号仅供教师端核对
  phone: string
  parentName: string
  parentPhone: string
  dorm: string
  hometown: string
  status: '在读' | '顶岗实习' | '休学'
  role: string
  enrollDate: string
}

export type AttStatus = '出勤' | '迟到' | '早退' | '病假' | '事假' | '旷课'

export interface AttendanceRecord {
  id: string
  studentId: string
  date: string // YYYY-MM-DD
  status: AttStatus
}

export type LeaveSlot = '早读'|'上午'|'下午'|'晚自习'|'归寝'
export type LeaveNotice = Pick<LeaveRequest,'studentId'|'start'|'end'|'startSlot'|'endSlot'> & {status:LeaveRequest['status']|'已销假'}
export interface LeaveRequest {
  departAt?:string
  guardianCheckedAt?:string
  handoff?:{kin:'爸爸'|'妈妈';verifiedAt:string;relayedAt?:string;paperAt?:string}
  startSlot?: LeaveSlot
  endSlot?: LeaveSlot
  expectedAt?: string
  returnedAt?: string
  source?: '班干部'|'离线交接'|'教师'
  decidedAt?: string
  id: string
  studentId: string
  type: '事假' | '病假' | '公假'
  start: string
  end: string
  reason: string
  status: '待审批' | '已批准' | '已驳回'
  createdAt: string
}

export interface ConductRecord {
  id: string
  studentId: string
  date: string
  kind: '加分' | '减分'
  points: number
  category: string
  reason: string
}

export interface GradeRecord {
  id: string
  studentId: string
  exam: string
  subject: string
  score: number
}

export interface DormCheck {
  dueDate?: string
  checkedAt?: string
  resolution?: string
  id: string
  dorm: string
  date: string
  score: number
  issue: string
}

export interface ContactRecord {
  outcome?:string
  writeForm?: boolean
  id: string
  studentId: string
  date: string
  method: '电话' | '微信' | '家访' | '面谈'
  content: string
  followUp: string
}

export interface TalkRecord {
  outcome?:string
  reuse?: {report:boolean; comment:boolean; log:boolean; form?:boolean}
  summary?: string
  id: string
  studentId: string
  date: string
  topic: string
  content: string
  mood: '良好' | '平稳' | '需关注'
  followUp: string
}

export interface TodoItem {
  id: string
  title: string
  date: string
  done: boolean
  priority: '高' | '中' | '低'
}

export interface KeyDate {
  id: string
  title: string
  date: string
  category: '教务' | '收费' | '活动' | '安全' | '升学' | '其他'
  note: string
}

export interface SafetyCheck {
  id: string
  date: string
  area: string
  result: '合格' | '需整改'
  issue: string
  deadline: string
  rectified: boolean
}

// 早期班务功能参考过 class-teacher-skills 的场景设计。
// 分享版沿用工作台存档字段，评语、报告及作业提醒的生成逻辑与文案已独立重写。

/** 每项作业按学生编号分别记录未交和迟交情况。 */
export interface HomeworkTask {
  id: string
  title: string
  subject: string
  deadline: string
  missingIds: string[]
  lateIds: string[]
  note: string
  done: boolean
  createdAt: string
}

/** 按行存储学生编号，空座位用空字符串表示。 */
export interface SeatPlan {
  rows: number
  cols: number
  seats: string[]
  createdAt: string
  note: string
}

/** 每周基础表和按日期单独调整的值日安排。 */
export interface DutyMember {
  studentId: string
  role: string
}

export interface DutyGroup {
  id: string
  label: string // 如「第1周」
  members: DutyMember[]
  start?: string
  overrides?: Record<string, DutyMember[]>
}

/** 教师按学期保存的个人评语。 */
export interface StudentComment {
  id: string
  studentId: string
  term: string
  content: string
  updatedAt: string
}

export type StoredForm = { title:string; time:string; form:string; value:object; previous?:object; studentId?:string; sourceId?:string; edited?:boolean }
export interface AppData {
  docDrafts?: Record<string,StoredForm>
  care?: {enabled:boolean; days:number; pauses:Record<string,string>}
  backupTerm?: string
  students: Student[]
  attendance: AttendanceRecord[]
  leaves: LeaveRequest[]
  conduct: ConductRecord[]
  grades: GradeRecord[]
  dormChecks: DormCheck[]
  contacts: ContactRecord[]
  talks: TalkRecord[]
  todos: TodoItem[]
  keyDates: KeyDate[]
  safetyChecks: SafetyCheck[]
  homework: HomeworkTask[]
  seatPlan: SeatPlan | null
  dutyGroups: DutyGroup[]
  dormDuties?: (DutyMember & {dorm:string; date:string})[]
  comments: StudentComment[]
  classInfo: { className: string; teacher: string; excusedToday?: string[]; leaveOnly?: boolean; leaveBoard?: LeaveNotice[]; timetable?: Record<number, CourseSlot[]> }
}

// ============ 班级初始选项 ============

export const CLASS_NAME = '我的班级'
export const EXAMS = ['期中考试', '期末考试', '单元测验']
export const SUBJECTS = ['语文', '数学', '英语', '历史', '地理', '物理', '化学', '生物', '道德与法治']
export const SKILL_SUBJECT = '综合实践'
export const CONDUCT_CATEGORIES = ['课堂纪律', '宿舍卫生', '两操集会', '好人好事', '技能竞赛', '违纪处理', '出勤表现']


/** 值日岗位：擦黑板 1 人、扫地 2 人、拖地 1 人、倒垃圾 1 人，共 5 人 */
export const DUTY_ROLES = ['擦黑板', '扫地', '扫地', '拖地', '倒垃圾']

export interface CourseSlot {
  period: string // 节次
  course: string
  teacher: string
}

export const CLASS_TIMETABLE: Record<number, CourseSlot[]> = {}

// ============ 空白结构（名册仅从本地数据文件加载） ============



export function seedData(): AppData {
  return {
    students: [],
    attendance: [],
    leaves: [],
    conduct: [],
    grades: [],
    dormChecks: [],
    contacts: [],
    talks: [],
    todos: [],
    keyDates: [],
    safetyChecks: [],
    homework: [],
    seatPlan: null,
    dutyGroups: [],
    comments: [],
    classInfo: { className: CLASS_NAME, teacher: '' },
  }
}

