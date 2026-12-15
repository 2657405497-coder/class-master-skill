import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { Maximize, Minimize, Pause, Play, RotateCcw, Shuffle, Square } from 'lucide-react'
import type { Student } from '@/lib/data'
import type { Roll } from './useRoll'
import { Pupil, RoomDefs, RoomFloor, RoomWall } from './RoomArtwork'
import './live-room.css'

function pick(pool: string[], last: string) {
  const available = pool.length > 1 ? pool.filter(id => id !== last) : pool
  return available[Math.floor(Math.random() * available.length)] ?? ''
}

function useSceneSize() {
  const ref = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(0)
  const [height, setHeight] = useState(window.innerHeight)
  useLayoutEffect(() => {
    const node = ref.current
    if (!node) return
    const measure = () => {
      if (node.clientWidth) setWidth(node.clientWidth)
      setHeight(window.innerHeight)
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(node)
    window.addEventListener('resize', measure)
    return () => {observer.disconnect();window.removeEventListener('resize',measure)}
  }, [])
  return {ref, width, height}
}

interface LiveProps {
  roll: Roll
  positions: (Student | null | undefined)[]
  columns: number
  remaining: Student[]
  daily: boolean
  name: string
  renderDesk: (student: Student, scene: boolean) => ReactNode
}

export default function LiveClassroom({ roll, positions, columns, remaining, daily, name, renderDesk }: LiveProps) {
  const { ref,width,height } = useSceneSize()
  const [hour,setHour] = useState(() => new Date().getHours())
  const [quiet,setQuiet] = useState(() => {
    try {
      const stored = localStorage.getItem('room-still')
      if (stored !== null) return stored === '1'
    } catch { /* use system preference */ }
    return matchMedia('(prefers-reduced-motion: reduce)').matches
  })
  const [full,setFull] = useState(false)
  const [drawn,setDrawn] = useState<string[]>([])
  const [current,setCurrent] = useState('')
  const [running,setRunning] = useState(false)
  const stage = useRef<HTMLDivElement>(null)
  const blocked = (id: string) => roll.excused.has(id) || ['病假','事假','旷课','早退'].includes(roll.records.get(id) ?? '')
  const candidates = roll.visible.filter(s => !blocked(s.id))
  const pool = candidates.filter(s => !drawn.includes(s.id))
  const active = roll.visible.find(s => s.id === current)
  const ids = JSON.stringify(pool.map(s => s.id))
  const spinning = running && pool.length > 0
  const compact = width < 730

  useEffect(() => {
    const clock = setInterval(() => setHour(new Date().getHours()),60000)
    return () => clearInterval(clock)
  }, [])
  useEffect(() => {
    if (!spinning || quiet) return
    const available: string[] = JSON.parse(ids)
    const spin = setInterval(() => setCurrent(prev => pick(available,prev)),135)
    return () => clearInterval(spin)
  }, [spinning, ids, quiet])
  useEffect(() => {
    if (!full) return
    const node = stage.current
    const exit = (event: KeyboardEvent) => { if (event.key === 'Escape') setFull(false) }
    const watch = () => { if (!document.fullscreenElement) setFull(false) }
    const before = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    document.addEventListener('fullscreenchange', watch)
    window.addEventListener('keydown',exit)
    return () => {
      window.removeEventListener('keydown',exit)
      document.removeEventListener('fullscreenchange', watch)
      document.body.style.overflow = before
      if (document.fullscreenElement === node && document.fullscreenElement) void document.exitFullscreen().catch(()=>{})
    }
  }, [full])

  function draw() {
    if (!pool.length) return
    if (!spinning && !quiet) {
      setCurrent(pick(pool.map(s => s.id),current))
      setRunning(true)
    } else {
      const chosen = spinning && pool.some(s=>s.id===current) ? current : pick(pool.map(s=>s.id),current)
      setCurrent(chosen)
      setDrawn(prev => [...prev, chosen])
      setRunning(false)
    }
  }

  function toggleFull() {
    if (full) { setFull(false); return }
    setFull(true)
    // The overlay still works where native fullscreen is unavailable.
    if (stage.current?.requestFullscreen) void stage.current.requestFullscreen().catch(()=>{})
  }

  const dark = hour < 6 || hour >= 19
  const period = dark ? 'night' : hour < 9 ? 'dawn' : hour < 16 ? 'day' : 'sunset'
  const sequence = positions.length ? [...positions] : [...roll.visible]
  const cols = positions.length ? columns : width < 324 ? 3 : width < 510 ? 4 : width < 660 ? 5 : width < 810 ? 6 : 7
  if (positions.length && remaining.length) sequence.push(...remaining)
  const rows = Math.max(1, Math.ceil(sequence.length / cols))
  const world = positions.length ? Math.max(width,cols*91) : width
  const wall = Math.max(103,Math.min(228,world*(compact?.17:.153)))
  const fit = (height - (full?54:302) - wall - 8)/(rows*.663+.17)
  const size = Math.min(172,world / (cols+ (compact?.24:1.05)) * .96, compact ? 123 : Math.max(108,fit))
  const pitch = Math.max(62,size*.663)
  const floor = rows*pitch + size*.17 + 8
  const nameUnits = [...(active?.name || name)].reduce((sum,c) => sum + (c.charCodeAt(0)<128?.61:1.06),0)
  const classSize = Math.max(10,Math.min(36,wall*.192,world*(compact?.44:.27)/(nameUnits||1)))

  return <div ref={stage} className={'rr-stage'+(full?' rr-full':'')+(quiet?' rr-still':'')+(daily?' rr-daily':'')}
    data-light={period} onKeyDown={event=>{
      if(full && event.key===' ' && event.target===stage.current){event.preventDefault();draw()}
    }} tabIndex={-1}>
    <div className="rr-dock">
      <div className="rr-group">
        <button type="button" className={'rr-draw'+(spinning?' stop':'')} onClick={draw} disabled={!pool.length}>
          {spinning?<Square size={14} fill="currentColor"/>:<Shuffle size={16}/>}{spinning?'停止点名':quiet?'抽取一人':'随机点名'}
        </button>
        <span className="rr-tally" title="仅从当前可见名单抽取，跳过已批假、病假、事假、早退和旷课。每轮不重复。">
          {spinning?'抽取中…':active ? '已抽到 '+active.name : candidates.length ? '本轮不重复' : '无人可抽'}
          <i>剩 {pool.length} 人</i>
        </span>
        <button className="rr-icon" title="重置本轮点名" aria-label="重置点名" disabled={!drawn.length&&!spinning} onClick={()=>{
          setRunning(false);setDrawn([]);setCurrent('')
        }}><RotateCcw size={15}/></button>
      </div>
      <div className="rr-group">
        <button className="rr-icon" aria-pressed={quiet} aria-label="减弱动效" title={quiet?'开启动效':'减弱动效'} onClick={()=>{
          setQuiet(!quiet)
          if (spinning) { setRunning(false);setCurrent('') }
          try {localStorage.setItem('room-still',quiet?'0':'1')}catch{/* per-tab fallback */}
        }}>{quiet?<Play size={15}/>:<Pause size={15}/>}<span>{quiet?'开启动效':'减弱动效'}</span></button>
        <button className="rr-icon" onClick={toggleFull} title={full?'退出投屏':'投屏全屏'} aria-label={full?'退出投屏':'投屏全屏'}>
          {full?<Minimize size={16}/>:<Maximize size={16}/>}<span>{full?'退出投屏':'投屏全屏'}</span>
        </button>
      </div>
    </div>
    <div className="rr-wrap" ref={ref}>
      {width>0 && <div className="rr-world" style={{width:world===width?'100%':world,height:wall+floor}}>
        <RoomDefs/>
        <div className="rr-ground" style={{top:wall*.83}}><RoomFloor rows={rows}/></div>
        <div className="rr-back" style={{height:wall}}>
          <RoomWall dark={dark} quiet={quiet} compact={compact}/>
          <div className="rr-writing" style={{fontSize:classSize}} aria-live={spinning?'off':'polite'}>
            <small>{spinning?'随 机 点 名':active?'请 这 位 同 学 回 答':'星 期'+ '日一二三四五六'[new Date(roll.now).getUTCDay()]+'　·　'+roll.now.slice(5).replace('-',' 月 ')+' 日'}</small>
            <strong className={active?'rr-picked':''}>{active?.name || name || '我的教室'}</strong>
          </div>
        </div>
        <div className="rr-dust" aria-hidden>{Array.from({length:24},(_,i)=><i key={i} style={{left:(i*37)%88+'%',top:(i*17)%92+'%',animationDelay:-i*1.71+'s'}}/>)}</div>
        {sequence.map((s,i) => {
          const row = Math.floor(i/cols), col = i%cols
          const z = rows===1?1:row/(rows-1)
          const extent = compact ? .98+z*.015 : .82+.17*z
          const depth = compact ? 1 : .89+.12*z
          const w = size*depth
          const left = world*.5 + ((col+.5)/cols-.5)*world*(compact?.998:.95)*extent
          const top = wall+row*pitch*(compact?1:.94+.06*z)
          const selected = s && active?.id===s.id
          return <div inert={full} key={s?.id ?? 'vacancy-'+i} className={'rr-seat'+(selected?' rr-active':'')+(selected&&!spinning?' rr-chosen':'')+(s && drawn.includes(s.id)?' rr-drawn':'')}
            style={{left,top,width:w,height:w*.782,'--rr-name':Math.max(10,Math.min(17,w*.135,w*.51/(s?.name.length||1)))+'px'} as CSSProperties}>
            {s ? renderDesk(s,true) : <><Pupil s={null}/><b>空座</b></>}
            {selected && !spinning && <span className="rr-burst" aria-hidden>✦</span>}
          </div>
        })}
      </div>}
    </div>
    {positions.length>0 && remaining.length>0 && <div className="rr-foot">座位图后方补列 {remaining.length} 名未排座学生，不改动原座位表。</div>}
  </div>
}
