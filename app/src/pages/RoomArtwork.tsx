import { memo, useEffect, useState, type CSSProperties } from 'react'
import type { Student } from '@/lib/data'

const indices = (n: number) => Array.from({ length:n }, (_, i) => i)
const books = ['#47867d','#f2be68','#ab5844','#496192','#ffedc9','#d78354','#82a798','#364c63']
const phase = (i: number) => ({ '--phase': -(i % 37) * 0.37 + 's' }) as CSSProperties

function WallClock({ quiet }: { quiet: boolean }) {
  const [time,setTime] = useState(() => new Date())
  useEffect(() => {
    const tick = setInterval(() => setTime(new Date()), quiet ? 10000 : 1000)
    return () => clearInterval(tick)
  }, [quiet])
  return <g transform="translate(1027 77)">
    <circle cy="4" cx="2" r="36" fill="#936748" opacity=".2"/>
    <circle r="35" fill="#855334" stroke="#744526" strokeWidth="2"/>
    <circle r="31" fill="#fff9dc" stroke="#dfb880" strokeWidth="1.7"/>
    {indices(12).map(i => <path key={i} d="M0 -26 v4" transform={'rotate('+i*30+')'} stroke="#675345" strokeWidth={i%3?1.6:2.6}/>)}
    <g stroke="#393a35" strokeLinecap="round">
      <path d="M0 3V-15" strokeWidth="4" transform={'rotate('+(time.getHours()*30 + time.getMinutes()/2)+')'}/>
      <path d="M0 4V-22" strokeWidth="2.8" transform={'rotate('+time.getMinutes()*6+')'}/>
      {!quiet && <path d="M0 5V-24" stroke="#d26532" strokeWidth="1.5" transform={'rotate('+time.getSeconds()*6+')'}/>}
    </g>
    <circle r="3.3" fill="#cd6539"/>
    <path d="M-23 -12 Q-10 -36 15 -23" fill="none" stroke="white" opacity=".47" strokeWidth="6" strokeLinecap="round"/>
  </g>
}

function Plant({ x,y,scale=1 }: {x:number;y:number;scale?:number}) {
  return <g transform={'translate('+x+' '+y+') scale('+scale+')'}>
    <ellipse cx="5" cy="0" rx="31" ry="5" fill="#462d18" opacity=".14"/>
    <g className="rr-sprig" style={phase(x)}>
      {[-61,-40,-16,8,31,57].map((a,i) => <g transform={'rotate('+a+' 0 -25) scale(1 '+[.71,.84,1.07,.98,.84,.65][i]+')'} key={a}>
        <path d="M0 -23 Q-9 -52 -3 -76" stroke="#396441" strokeWidth="3" fill="none"/>
        <path d="M-4 -54 C-31 -62 -18 -98 4 -112 C17 -92 24 -61 -4 -54" fill={['#629550','#4d8444','#7da24f','#3d7544','#68984e','#96ad57'][i]}/>
        <path d="M-4 -54 Q-8 -73 4 -104 M-4 -68 l11 -11 M-3 -81 l-6 -10" fill="none" stroke="#d2dc78" opacity=".48" strokeWidth="2"/>
      </g>)}
    </g>
    <path d="M-24 -33 H24 L18 -5 Q17 2 0 2 T-18 -5Z" fill="url(#rr-pot)"/>
    <ellipse cy="-33" rx="25" ry="5" fill="#ffe7b5"/>
    <path d="M-24 -32 Q0 -24 24 -32" stroke="#e7ad79" strokeWidth="5" fill="none"/>
  </g>
}

function WindowScene({ dark }: {dark:boolean}) {
  return <g>
    <defs>
      <clipPath id="rr-glazing"><path d="M-30 -10H187V179L-30 216Z"/></clipPath>
      <linearGradient id="rr-sky" x2="0" y2="1"><stop stopColor={dark?'#223961':'#76c7e4'}/><stop offset="1" stopColor={dark?'#c29b88':'#fff9c8'}/></linearGradient>
      <linearGradient id="rr-curtain"><stop stopColor="#699991"/><stop offset=".2" stopColor="#c5e4ca"/><stop offset=".46" stopColor="#87afa1"/><stop offset=".78" stopColor="#d8eac9"/><stop offset="1" stopColor="#88af9f"/></linearGradient>
    </defs>
    <g clipPath="url(#rr-glazing)">
      <rect width="200" height="235" fill="url(#rr-sky)"/>
      {dark && <><circle cx="67" cy="34" r="14" fill="#fff9d1"/>{indices(12).map(i=><circle key={i} cx={(i*37)%185} cy={i*19%64} r="1.7" fill="white"/>)}</>}
      <g className="rr-cloud" fill="#fffdf1" opacity={dark?.18:.87}>
        <path d="M-3 46 Q5 32 25 32 Q49 6 70 30 Q84 25 90 39 Q115 37 119 47Z"/>
        <path d="M88 76 Q105 60 120 67 Q139 37 156 64 Q170 58 189 75Z"/>
      </g>
      <path d="M-15 114L24 89 79 111 141 82 187 101V230H-15" fill="#8eb8ae"/>
      <path d="M28 158V119L82 96H169V165" fill="#f9e8b6"/>
      <path d="M17 123L75 90H171L193 103H80Z" fill="#bd6742"/>
      {indices(4).map(i=><rect key={i} width="13" height="19" x={83+i*23} y="113" fill={dark?'#ffcd77':'#84a6b2'} />)}
      <g className="rr-canopy">
        <path d="M42 220 Q37 146 -10 59 M26 121 L59 85 M31 142 L89 104" fill="none" stroke="#877349" strokeWidth="7"/>
        {indices(90).map(i=>{
          const x = i*67%214 - 17
          const y = (x<65?82:156) + Math.sin(i*5.32)*25 + 7*Math.sin(i*1.63)
          return <circle key={i} r={10+i%18} cx={x} cy={y} fill={['#588b4f','#86b162','#a7c65e','#659c60','#c7d873'][i%5]}/>
        })}
      </g>
      {dark && <rect width="200" height="230" fill="#182846" opacity=".43"/>}
      <path d="M33 -2 L-5 86 V151 L73 -2 M125 -6 L31 198H57L151 -6" fill="#fff" opacity=".18"/>
      <path d="M26 0V213 M106 0V197 M-8 53L184 63" stroke="#fffbe0" strokeWidth="9"/>
      <path d="M32 0V213 M112 0V197 M-8 59L184 69" stroke="#a39074" strokeWidth="2" opacity=".55"/>
    </g>
    <path d="M0 211L190 177 V0 M0 209L190 175" stroke="#ac794b" strokeWidth="10" fill="none"/>
    <path d="M0 204L185 172V0" stroke="#fff6c9" strokeWidth="8" fill="none"/>
    <g className="rr-curtain">
      <path d="M127 -4 H206 Q192 60 195 107 Q201 154 210 191 Q191 205 154 189 Q170 146 173 106 Q135 78 127 -4" fill="url(#rr-curtain)" />
      <path d="M141 1Q143 63 176 105L165 192 M183 -7Q167 48 181 108L183 195" stroke="#628e7b" opacity=".34" fill="none" strokeWidth="4"/>
      <path d="M171 103L196 100L198 111L170 113" fill="#cf9052"/>
    </g>
    <Plant x={65} y={192} scale={.55}/>
  </g>
}

function Bookcase() {
  return <g>
    <path d="M1101 101H1379V240H1101Z" fill="#623a27" opacity=".25"/>
    <path d="M1090 96H1362V229H1090Z" fill="#ab7145" stroke="#955334" strokeWidth="2"/>
    {[0,1].map(row=><g transform={'translate(1099 '+(103+row*62)+')'} key={row}>
      <rect width="254" height="54" fill="url(#rr-shelf)"/>
      {indices(22).map(i=>{
        const h = 25 + ((i*13+row*17)%24)
        return <g key={i} transform={'translate('+(i*11.25+4)+' 53) rotate('+(i%9===4?-12:0)+')'}>
          <rect y={-h} width="10.5" height={h} rx="1.5" fill={books[(i*19+row*5)%8]}/>
          <path d={'M2 '+(6-h)+' h6 M2 -7 h6'} stroke="#ffebbb" strokeWidth={i%2?1.6:2.6} opacity=".8"/>
        </g>
      })}
      <path d="M88 0v54m88 0v54" stroke="#bd8555" strokeWidth="8"/>
      <path d="M-5 0H257V11H-5" fill="#462416" opacity=".16"/>
      <path d="M-6 56H258" stroke="#f0c891" strokeWidth="2"/>
    </g>)}
    <rect x="1082" y="93" width="289" height="10" rx="3" fill="#ce9055"/>
    <rect x="1082" y="91" width="289" height="5" rx="2" fill="#facb85"/>
    <Plant x={1117} y={90} scale={.56}/>
    {[0,1,2].map(i=><g key={i} transform={'translate('+(1152-i%2*6)+' '+(82-i*11)+')'}><rect width="62" height="10" rx="2" fill={books[i]}/><path d="M6 5H62" stroke="#ffefc6" strokeWidth="6"/></g>)}
    <g transform="translate(1268 49)">
      <path d="M-19 40H17 M0 37V29 M-16 23A33 33 0 1 0 16 -29" stroke="#935d37" strokeWidth="5" fill="none" strokeLinecap="round"/>
      <g transform="rotate(23)"><circle r="26" fill="#6ab0bb"/>
        <path d="M-24 -9Q-17 -26 3 -25L0 -12L-13 -11L-8 -3L-16 3ZM-10 7L-6 2L6 6L0 16L-8 24M12 -20L23 -9L16 1L21 7L15 16L7 5L6 -8" fill="#b7c969"/>
        <ellipse rx="13" ry="26" fill="none" stroke="#ffedaf" opacity=".42"/><path d="M-26 1H26" stroke="#ffedaf" opacity=".42"/>
      </g><circle r="26" fill="url(#rr-globe)"/>
    </g>
    <Plant x={1351} y={230} scale={1.18}/>
  </g>
}

export const RoomWall = memo(function RoomWall({ dark, quiet, compact }: {dark:boolean;quiet:boolean;compact:boolean}) {
  return <svg className="rr-wall" viewBox={compact?'206 0 988 245':'0 0 1400 245'} preserveAspectRatio="none" aria-hidden="true">
    <defs>
      <linearGradient id="rr-plaster"><stop stopColor="#f4ddac"/><stop offset=".16" stopColor="#fff8de"/><stop offset=".68" stopColor="#f8e7bf"/><stop offset="1" stopColor="#dec49d"/></linearGradient>
      <linearGradient id="rr-oak" x2="0" y2="1"><stop stopColor="#fae1a9"/><stop offset=".6" stopColor="#d29c5e"/><stop offset="1" stopColor="#9c5e39"/></linearGradient>
      <linearGradient id="rr-green" x2=".9" y2=".2"><stop stopColor="#38675c"/><stop offset="1" stopColor="#19473f"/></linearGradient>
      <linearGradient id="rr-pot"><stop stopColor="#f6dcb6"/><stop offset=".34" stopColor="#ffeece"/><stop offset="1" stopColor="#ad6542"/></linearGradient>
      <linearGradient id="rr-shelf" x2="0" y2="1"><stop stopColor="#5e3224"/><stop offset="1" stopColor="#8b5332"/></linearGradient>
      <radialGradient id="rr-globe" cx=".25" cy=".24" r=".86"><stop stopColor="white" stopOpacity=".44"/><stop offset=".57" stopColor="#354237" stopOpacity="0"/><stop offset="1" stopColor="#331b14" stopOpacity=".46"/></radialGradient>
      <pattern id="rr-wood-strip" width="34" height="66" patternUnits="userSpaceOnUse">
        <rect width="34" height="66" fill="#d7a36f"/>
        <path d="M1 0V66" stroke="#b78254" strokeWidth="2"/>
        <path d="M3.5 0V66" stroke="#f4cb8b" strokeWidth="2"/>
      </pattern>
      <linearGradient id="rr-spot" x2="0" y2="1"><stop stopColor="#fff5cc" stopOpacity=".48"/><stop offset="1" stopColor="#fff5cc" stopOpacity="0"/></linearGradient>
    </defs>
    <rect width="1400" height="209" fill="url(#rr-plaster)"/>
    <rect y="150" width="1400" height="60" fill="url(#rr-wood-strip)"/>
    <rect y="143" width="1400" height="10" fill="url(#rr-oak)"/>
    <rect y="200" width="1400" height="11" fill="#ae7146"/>
    <rect width="1400" height="9" fill="url(#rr-oak)" />
    <path d="M0 0H202V209L0 245" fill="#e5bd80"/>
    {compact ? <g transform="translate(205 0) scale(.75 1)"><WindowScene dark={dark}/></g> : <WindowScene dark={dark}/>}
    {!compact && <g transform="translate(237 40)">
      <rect x="4" y="4" width="159" height="92" rx="3" fill="#714b35" opacity=".18"/>
      <rect width="159" height="92" rx="3" stroke="#ac7441" strokeWidth="5" fill="#c69c64"/>
      <path d="M0 0H159" stroke="#f4bd73" strokeWidth="3"/>
      <g transform="rotate(-7 30 35)">
        <rect x="9" y="14" width="50" height="57" fill="#fff7df"/>
        <rect x="13" y="18" width="42" height="39" fill="#88c9cf"/>
        <circle cx="40" cy="30" r="7" fill="#fff2a9"/>
        <path d="M13 45L27 30L39 44L46 36L55 44V57H13" fill="#609864"/>
        <circle cx="30" cy="14" r="4" fill="#ba4b34"/>
      </g>
      <g transform="rotate(6 94 49)">
        <rect x="68" y="14" width="63" height="65" fill="#fbf1d3"/>
        <rect x="69" y="14" width="62" height="12" fill="#df7953"/>
        <path d="M76 34h44M76 42h32M76 50h44M76 58h30M76 66h20" stroke="#ad9779" strokeWidth="3"/>
        <circle cx="98" cy="14" r="4" fill="#245744"/>
      </g>
      <g transform="rotate(-9 126 55)"><rect x="109" y="43" width="35" height="35" fill="#ffdc75"/><path d="M119 57q7 10 14 0 M122 52h1m6 0h1" fill="none" strokeLinecap="round" stroke="#995438" strokeWidth="2.5"/></g>
    </g>}
    <g>
      <rect x="435" y="42" width="544" height="139" rx="6" fill="#844722" opacity=".22"/>
      <rect x="427" y="32" width="546" height="139" rx="6" fill="#ad6b3b" stroke="#865332" strokeWidth="2"/>
      <rect x="432" y="36" width="536" height="130" rx="4" fill="url(#rr-green)" stroke="#ebb574" strokeWidth="5"/>
      <path d="M435 43H964 M440 42V160" stroke="#122f27" opacity=".22" strokeWidth="7"/>
      <path d="M434 62Q615 80 682 43M435 149Q512 123 607 136M818 72Q897 82 962 58" fill="none" stroke="#abcbb5" strokeWidth="9" opacity=".046"/>
      <g strokeLinecap="round" strokeLinejoin="round" fill="none">
        <path d="M470 80l4 10 11 1 -9 7 4 11 -10 -6 -10 6 4 -11 -9 -7 11 -1Z M901 71l6 4m-3 -10l-2 8" stroke="#f5d77d" strokeWidth="2"/>
        <path d="M905 92l42 -12 -12 29 -10 -11 -8 5 1 -9 -13 -2 42 -12 -22 18 M899 105q-22 17 -5 17 7 -3 0 -8t-21 2" stroke="#cee2d0" strokeWidth="2"/>
        <path d="M475 128q53 -6 77 0 m290 11q34 -8 75 -5" stroke="#a3c9b3" strokeWidth="1.7" opacity=".64"/>
      </g>
      <path d="M419 167H981" stroke="#b27845" strokeWidth="12" strokeLinecap="round"/>
      <path d="M417 163H983" stroke="#f7ce8b" strokeWidth="5" strokeLinecap="round"/>
      <rect x="878" y="150" width="47" height="11" rx="3" fill="#d9a056"/>
      <rect x="879" y="157" width="45" height="4" fill="#543a2c"/>
      <path d="M456 158h19m5 0h16" stroke="#fff6c9" strokeWidth="4" strokeLinecap="round"/>
    </g>
    {[550,850].map(x=><g key={x} transform={'translate('+x+' 0)'}>
      <path d="M-88 1v15m176 -15v15" stroke="#7b7a60" strokeWidth="3"/>
      <rect x="-104" y="13" width="208" height="11" rx="5" fill="#677167"/>
      <rect x="-100" y="20" width="200" height="6" rx="3" fill="#fffbe1"/>
      <path d="M-99 25H99L149 117H-149Z" fill="url(#rr-spot)" opacity={dark?1:.48}/>
    </g>)}
    <WallClock quiet={quiet}/>
    <Bookcase/>
    <Plant x={378} y={221} scale={.86}/>
    <g transform="translate(700 192)">
      <ellipse cy="43" rx="160" ry="12" fill="#985421" opacity=".17"/>
      <path d="M-117 -10H117L121 32H-121Z" fill="#99552b" stroke="#98512b" strokeWidth="2"/>
      <path d="M-110 -6H110L112 29H-112Z" fill="#ce8951"/>
      <path d="M-96 2H96V24H-96Z" fill="#ba743d" stroke="#f1b578" strokeWidth="2"/>
      <path d="M-127 -26H127L134 -12H-134" fill="#f8cd88" stroke="#c98b4e" strokeWidth="2"/>
      <rect x="-135" y="-13" width="270" height="8" rx="2" fill="#ae6838"/>
      <path d="M-132 32H132V38H-132Z" fill="#8f4e30"/>
      <g transform="translate(-76 -26)">
        <rect x="-26" y="-9" width="50" height="10" rx="2" fill="#477975"/><path d="M-20 -4H24" stroke="#ffedbd" strokeWidth="6"/>
        <rect x="-21" y="-18" width="52" height="10" rx="2" fill="#bc5b3f"/><path d="M-15 -13H31" stroke="#fff1ca" strokeWidth="5"/>
      </g>
      <path d="M-32 -28Q-14 -32 0 -25Q12 -32 29 -28L38 -18Q12 -20 0 -16Q-11 -20 -38 -18Z" fill="#fffdea" stroke="#ceab7a" strokeWidth="1.5"/>
      <path d="M0 -25V-16" stroke="#ceab7a" strokeWidth="1.6"/>
      <g transform="translate(93 -23)">
        <path d="M0 -2L-6 -42M0 -4L9 -38M2 -4L1 -48" stroke="#aa5344" strokeWidth="3.2"/>
        <path d="M-13 -25H13L10 0H-10" fill="#568785"/>
        <path d="M-9 -22L-7 -4" stroke="#a0c1a1" strokeWidth="3"/>
      </g>
      <path d="M-14 7Q-6 5 0 10Q6 5 14 7V19Q6 17 0 22Q-6 17 -14 19Z" fill="#ffe4ac"/>
    </g>
  </svg>
})

export const RoomFloor = memo(function RoomFloor({rows}:{rows:number}) {
  const height = rows * 100 + 56
  const x = (i:number, y:number) => 700 + (i-7)*116*(.75+.5*y/height)
  const y = (i:number) => height*(.78*i/rows+.22*(i/rows)**2)
  return <svg className="rr-floor" viewBox={'0 0 1400 '+height} preserveAspectRatio="none" aria-hidden>
    <defs>
      <linearGradient id="rr-floor-tint" x2=".2" y2="1"><stop stopColor="#91552f" stopOpacity=".32"/><stop offset=".14" stopColor="#ffdc9c" stopOpacity=".09"/><stop offset=".82" stopColor="#fff3ca" stopOpacity=".17"/><stop offset="1" stopColor="#704529" stopOpacity=".06"/></linearGradient>
      <linearGradient id="rr-sunlit" x2=".84" y2=".8"><stop stopColor="#fffcc6" stopOpacity=".96"/><stop offset="1" stopColor="#fff8c4" stopOpacity=".07"/></linearGradient>
    </defs>
    <rect width="1400" height={height} fill="#d9a86c"/>
    {indices(18).map(t=>{
      const k = t-2
      const a=x(k,0), b=x(k,height)
      return <g key={t}>
        <path d={'M'+a+' 0L'+b+' '+height+'H'+(b+145)+'L'+(a+87)+' 0Z'} fill={['#eab978','#e6b16d','#e9b87b','#eab772'][t%4]}/>
        <path d={'M'+a+' 0L'+b+' '+height} stroke="#c18953" strokeWidth="1.2"/>
        <path d={'M'+(a+3)+' 0L'+(b+3)+' '+height} stroke="#f8d490" strokeWidth="1.7"/>
        {indices(Math.ceil(rows/2)).map(j=>{
          const h=y(2*j+(t%4)*.55)
          return <path key={j} d={'M'+x(k,h)+' '+h+'H'+x(k+1,h)} stroke="#a86f3e" opacity=".43" strokeWidth="1.8"/>
        })}
        {indices(4).map(i=>{
          const h = (i*89+t*47)%height
          const s = k+.16+i*.2
          return <path key={i} d={'M'+x(s,h)+' '+h+'Q'+x(s+.08,h+70)+' '+(h+70)+' '+x(s,h+156)+' '+(h+156)} fill="none" stroke="#b3743f" opacity=".23" strokeWidth="1.3"/>
        })}
      </g>
    })}
    <rect width="1400" height={height} fill="url(#rr-floor-tint)"/>
    <g className="rr-rays">
      {indices(5).map(i=><path key={i} d="M0 0L730 214L816 339L0 99Z" transform={'translate(0 '+(i*144-30)+')'} fill="url(#rr-sunlit)"/>)}
    </g>
  </svg>
})

export function RoomDefs(){
  return <svg width="0" height="0" className="rr-defs" aria-hidden>
    <defs>
      <linearGradient id="rr-top" x2=".6" y2="1"><stop stopColor="#fff2b7"/><stop offset="1" stopColor="#f6c078"/></linearGradient>
      <linearGradient id="rr-front" x2=".2" y2="1"><stop stopColor="#b76a38"/><stop offset=".24" stopColor="#d9934d"/><stop offset="1" stopColor="#cb7b41"/></linearGradient>
      <radialGradient id="rr-face" cx=".35" cy=".48" r=".68"><stop stopColor="#ffeace"/><stop offset=".8" stopColor="#ffd1a2"/><stop offset="1" stopColor="#e49461"/></radialGradient>
      <radialGradient id="rr-hair" cx=".3" cy=".3" r=".8"><stop stopColor="#695049"/><stop offset=".64" stopColor="#392c2b"/><stop offset="1" stopColor="#29282a"/></radialGradient>
      <g id="rr-desk-art">
        <ellipse cx="89" cy="117" rx="74" ry="8" fill="#734824" opacity=".23"/>
        <path d="M22 98H143L173 114L164 120H42Z" fill="#704225" opacity=".16"/>
        <path d="M21 82L19 117 M139 82L141 117" stroke="#605e54" strokeWidth="9" strokeLinecap="round"/>
        <path d="M19 85L17 115 M137 85L139 115" stroke="#aca388" strokeWidth="3"/>
        <rect x="15" y="77" width="130" height="36" rx="4" fill="url(#rr-front)" stroke="#98552d" strokeWidth="2"/>
        <path d="M22 108H137M22 104h21m67 -9h27" stroke="#f3b060" strokeWidth="2"/>
        <path d="M8 77H152V83Q152 87 148 87H12Q8 87 8 83Z" fill="#a15a28"/>
        <path d="M20 59H140L152 78Q153 81 149 81H11Q7 81 8 78Z" fill="url(#rr-top)" stroke="#b97c39" strokeWidth="2"/>
        <path d="M12 78H148" stroke="#ffeea1" strokeWidth="2.5"/>
        <path d="M23 95h3m108 0h3" stroke="#99542d" strokeWidth="4" strokeLinecap="round"/>
        <rect x="34" y="84" width="92" height="25" rx="5" fill="#fff7dc" stroke="#be743f" strokeWidth="1.3"/>
        <path d="M55 63Q70 61 80 64Q90 61 103 63L109 76Q91 73 80 76Q69 73 50 76Z" fill="#fffdf4" stroke="#d9aa6f"/>
        <path d="M80 64V75 M61 67H74M59 70H71M86 67H99M86 70H96" stroke="#b9beb3" strokeWidth="1.3"/>
      </g>
    </defs>
  </svg>
}

function seed(key:string) {
  let n = 5381
  for(const c of key) n = (Math.imul(n,33)^c.charCodeAt(0)) >>> 0
  n = Math.imul(n^(n>>>16), 0x45d9f3b)
  n = Math.imul(n^(n>>>16), 0x45d9f3b)
  return (n^(n>>>16)) >>> 0
}

const fringe = [
  'M-23 0Q-29 -16 -14 -23Q-8 -30 14 -24L13 -27Q30 -20 23 0L14 -14Q3 -5 -11 -7L-7 -13L-19 -8Z',
  'M-23 1Q-31 -17 -12 -23Q8 -32 23 -15L24 0L17 -9L8 -12L10 -6L-3 -13L-9 -8L-12 -14L-18 -11Z',
  'M-24 2Q-29 -28 0 -28Q26 -29 24 2L19 -6L18 -11L13 -6L-11 -6L-10 -15L-18 -6Z',
  'M-24 3Q-33 -23 -7 -23Q12 -33 23 -14L23 3L17 -8Q12 -11 9 -17Q0 -4 -18 -7Z',
  'M-24 3Q-31 -11 -21 -14L-25 -22L-12 -20L-10 -28L-5 -24L8 -30L9 -26Q28 -25 24 2L18 -7L14 -5L10 -10L3 -6L-2 -11L-9 -6L-15 -10Z',
  'M-24 0 Q-30 -4 -25 -13 Q-28 -24 -17 -22 Q-14 -31 -6 -27 Q4 -34 12 -26 Q25 -29 24 -17 Q30 -12 24 2 L20 -5 Q10 -2 7 -10 Q-2 -4 -9 -10 Q-12 -6 -20 -8Z',
]

export const Pupil = memo(function Pupil({s}:{s:Student|null}){
  const n = seed(s?.id ?? 'empty')
  const girl=s?.gender==='女'
  const style=(n>>>5)%6
  const raised=(n>>>13)%8===2
  const mirror=(n>>>10)%2
  const glasses=(n>>>19)%5===0
  const uniform=['#3c617d','#398880','#b8573b','#445f85','#66815d','#916048','#657cad','#967297','#e4a039'][n%9]
  return <svg viewBox="0 0 160 125" className="rr-pupil" aria-hidden style={phase(n)}>
    <rect x="43" y="35" width="74" height="40" rx="9" fill="#a86031" stroke="#91522e" strokeWidth="2"/>
    <rect x="45" y="36" width="70" height="27" rx="7" fill="#e39753"/>
    {s&&<g transform="translate(80 31)">
      {girl && style%2===0 && <rect x="-26" y="-12" width="52" height="45" rx="17" fill="#372d2c"/>}
      {girl && (style===1 || style===5) && [-1,1].map(dir=><g key={dir}><ellipse cx={dir*24} cy={style===5?-9:9} rx="10" ry={style===5?10:13} fill="url(#rr-hair)"/><circle cx={dir*22} cy={style===5?-13:4} r="3.5" fill="#efa959"/></g>)}
      {girl && style===3 && <ellipse cx="13" cy="-21" rx="12" ry="10" fill="url(#rr-hair)"/>}
      <path d="M-29 35Q-27 10 0 12Q27 10 29 35" fill={uniform} stroke="#664b3b" strokeWidth="1.3"/>
      <path d="M-13 18L-8 26L0 22L8 26L13 18 M-5 25L0 35L5 25" fill="#fff9e8"/>
      {raised && <g>
        <path d="M-21 24Q-41 27 -41 0" fill="none" stroke={uniform} strokeWidth="11" strokeLinecap="round"/>
        <g className="rr-wave"><path d="M-46 -1L-49 -11Q-50 -17 -46 -13L-44 -9L-44 -16Q-43 -20 -41 -17L-40 -10L-38 -15Q-34 -18 -35 -13L-36 -8L-32 -10Q-28 -10 -32 -6L-37 -1Z" fill="#ffdaae" stroke="#b96e3d" strokeWidth="1"/></g>
      </g>}
      <g transform={'rotate('+((n>>>20)%11-5)+')'}><g className="rr-head">
        <ellipse cx="0" cy="-4" rx="25" ry="23" fill="url(#rr-hair)"/>
        <ellipse cx="0" cy="0" rx="22" ry="21" fill="url(#rr-face)" stroke="#ad7043" strokeWidth="1.4"/>
        {[-1,1].map(dir=><g key={dir}>
          <ellipse cx={dir*22} cy="3" rx="4" ry="5" fill="#f6b081"/>
          <ellipse cx={dir*13} cy="9" rx="4.5" ry="2.7" fill="#f38e76" opacity=".52"/>
          <g className="rr-eyes">
            <ellipse cx={dir*9} cy="3" rx="2.6" ry="3.7" fill="#352721"/>
            <circle cx={dir*9-1} cy="1.6" r="1" fill="white"/>
          </g>
        </g>)}
        {glasses && <g fill="none" stroke="#5a4940" strokeWidth="1.6"><circle cx="-9" cy="3" r="7"/><circle cx="9" cy="3" r="7"/><path d="M-2 2H2"/></g>}
        {(n>>>16)%3===0 ? <path d="M-5 10H5Q0 19 -5 10" fill="#a74c39"/> : <path d="M-4 11Q0 15 4 11" stroke="#9a4f3d" strokeWidth="1.7" strokeLinecap="round" fill="none"/>}
        <path d={fringe[style]} fill="url(#rr-hair)" transform={mirror?'scale(-1 1)':undefined}/>
        {girl&&style===4&&<path d="M12 -18l5 5M15 -20l5 5" stroke="#efbb6e" strokeWidth="2.5" strokeLinecap="round"/>}
        <path d="M-16 -15q5 -7 11 -6" fill="none" stroke="#f8d5a9" strokeLinecap="round" strokeWidth="3" opacity=".32"/>
      </g></g>
    </g>}
    <use href="#rr-desk-art"/>
    {s&&<>
      <path d={raised?'M107 58Q115 66 96 67':'M52 58Q44 66 63 67M107 58Q115 66 96 67'} stroke={uniform} strokeWidth="10" strokeLinecap="round" fill="none"/>
      {!raised && <ellipse cx="65" cy="67" rx="6" ry="4.5" fill="#ffce99"/>}
      <ellipse cx="95" cy="67" rx="6" ry="4.5" fill="#ffce99"/>
      <path d="M91 70L101 54" stroke="#4d5362" strokeWidth="2.5"/>
      {n%3!==1&&<g transform={n%3?'translate(116 63)':'translate(24 63)'}><rect width="19" height="10" rx="2" fill={books[n%8]}/><path d="M3 8H18" stroke="#ffefcf" strokeWidth="2"/></g>}
    </>}
  </svg>
})
