// 卡通学生头像：按学号 hash 稳定生成发型/肤色/衣服颜色，视频同款 Q 版风格
const SKIN = ['#FFE0BD', '#FFD6AE', '#FFCDA0', '#F5CBA7']
const SHIRT = ['#7FB3E8', '#F2A7C3', '#8FD3A8', '#F7C873', '#B4A7E8', '#F2917E', '#7ECFD4', '#A8C686']
const HAIR_COLORS = ['#3B2F2F', '#26221F', '#4A3728', '#5B4232']

function hash(s: string): number {
  let h = 0
  for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0
  return h
}

export default function Buddy({ id, gender, size = 48 }: { id: string; gender: '男' | '女' | ''; size?: number }) {
  const h = hash(id)
  const skin = SKIN[h % SKIN.length]
  const shirt = SHIRT[(h >>> 3) % SHIRT.length]
  const hair = HAIR_COLORS[(h >>> 5) % HAIR_COLORS.length]
  const hairStyle = (h >>> 7) % 3 // 男: 0 短发 1 蓬松 2 呆毛；女: 0 双马尾 1 长发 2 丸子头
  const glasses = (h >>> 9) % 5 === 0
  const blush = '#F5A9A0'

  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden>
      {/* 身体 */}
      <path d="M14 62 C14 48 22 42 32 42 C42 42 50 48 50 62 Z" fill={shirt} />
      <path d="M27 43 L32 49 L37 43 L37 40 L27 40 Z" fill="#fff" opacity="0.85" />
      {/* 头 */}
      <circle cx="32" cy="28" r="16" fill={skin} />
      {/* 发型 */}
      {gender !== '女' ? (
        <>
          {hairStyle === 0 && <path d="M16 28 C16 16 24 11 32 11 C40 11 48 16 48 28 C48 24 44 18 32 18 C20 18 16 24 16 28 Z" fill={hair} />}
          {hairStyle === 1 && <path d="M15 27 C15 14 24 9 32 9 C40 9 49 14 49 27 C46 20 40 16 32 16 C24 16 18 20 15 27 Z" fill={hair} />}
          {hairStyle === 2 && (
            <g fill={hair}>
              <path d="M16 28 C16 16 24 11 32 11 C40 11 48 16 48 28 C48 24 40 18 32 18 C24 18 16 24 16 28 Z" />
              <path d="M32 11 C33 6 38 5 39 8 C36 7 34 9 33 12 Z" />
            </g>
          )}
        </>
      ) : (
        <>
          <path d="M16 30 C16 16 24 10 32 10 C40 10 48 16 48 30 L46 30 C47 22 42 17 32 17 C22 17 17 22 18 30 Z" fill={hair} />
          {hairStyle === 0 && (
            <g fill={hair}>
              <circle cx="13" cy="34" r="5" />
              <circle cx="51" cy="34" r="5" />
            </g>
          )}
          {hairStyle === 1 && <path d="M16 30 C14 40 16 46 18 48 L20 46 C18 42 18 36 18 31 Z M48 30 C50 40 48 46 46 48 L44 46 C46 42 46 36 46 31 Z" fill={hair} />}
          {hairStyle === 2 && <circle cx="32" cy="9" r="5" fill={hair} />}
        </>
      )}
      {/* 腮红 */}
      <circle cx="23" cy="33" r="2.4" fill={blush} opacity="0.6" />
      <circle cx="41" cy="33" r="2.4" fill={blush} opacity="0.6" />
      {/* 眼睛 */}
      {glasses ? (
        <g stroke="#444" strokeWidth="1.4" fill="none">
          <circle cx="26" cy="29" r="3.6" />
          <circle cx="38" cy="29" r="3.6" />
          <path d="M29.6 29 L34.4 29" />
        </g>
      ) : null}
      <circle cx="26" cy="29" r="1.7" fill="#26221F" />
      <circle cx="38" cy="29" r="1.7" fill="#26221F" />
      {/* 嘴 */}
      <path d="M29 35 Q32 37.5 35 35" stroke="#C96F5A" strokeWidth="1.4" fill="none" strokeLinecap="round" />
    </svg>
  )
}
