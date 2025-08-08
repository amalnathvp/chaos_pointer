import React, { useEffect, useMemo, useRef, useState } from 'react'
import { fetchScores, postScore } from './api'

const MAPPINGS = [
  // Each mapping transforms mouse delta (dx, dy) to cursor velocity (vx, vy)
  (dx, dy) => [ dx,  dy],      // normal
  (dx, dy) => [-dx,  dy],      // invert X
  (dx, dy) => [ dx, -dy],      // invert Y
  (dx, dy) => [-dx, -dy],      // invert both
  (dx, dy) => [ dy,  dx],      // swap
  (dx, dy) => [-dy, dx],       // rotate 90°
  (dx, dy) => [ dy, -dx],      // rotate -90°
  (dx, dy) => [-dy, -dx],      // swap+invert
  (dx, dy) => [ dx*0.5, dy*1.5],
  (dx, dy) => [ dx*1.5, dy*0.5],
]

const randomMappingIndex = (exclude) => {
  let idx = Math.floor(Math.random() * MAPPINGS.length)
  if (idx === exclude) idx = (idx + 1) % MAPPINGS.length
  return idx
}

export default function App() {
  const arenaRef = useRef(null)
  const [cursor, setCursor] = useState({ x: 0.5, y: 0.5 }) // normalized 0..1
  const [dot, setDot] = useState({ x: Math.random(), y: Math.random() })
  const [score, setScore] = useState(0)
  const [timeLeft, setTimeLeft] = useState(30)
  const [running, setRunning] = useState(false)
  const [name, setName] = useState('Player')
  const [board, setBoard] = useState([])
  const [mapIndex, setMapIndex] = useState(0)

  // Leaderboard load
  useEffect(() => {
    fetchScores().then(setBoard).catch(() => {})
  }, [])

  // Timer
  useEffect(() => {
    if (!running) return
    if (timeLeft <= 0) {
      setRunning(false)
      return
    }
    const id = setInterval(() => setTimeLeft(t => t - 1), 1000)
    return () => clearInterval(id)
  }, [running, timeLeft])

  // Change control mapping every 100-500ms while running (randomized cadence)
  useEffect(() => {
    if (!running) return
    let timeoutId
    let cancelled = false
    const scheduleNext = () => {
      if (cancelled) return
      const delay = 100 + Math.random() * 400 // 100ms .. 500ms
      timeoutId = setTimeout(() => {
        setMapIndex(i => randomMappingIndex(i))
        scheduleNext()
      }, delay)
    }
    scheduleNext()
    return () => {
      cancelled = true
      if (timeoutId) clearTimeout(timeoutId)
    }
  }, [running])

  // Handle mouse movement: transform deltas via mapping, integrate to cursor position
  useEffect(() => {
    const el = arenaRef.current
    if (!el) return
    let last = null

    const onMove = (e) => {
      if (!running) return
      const now = performance.now()
      if (last == null) { last = { x: e.clientX, y: e.clientY, t: now }; return }
      const dt = Math.max(1, now - last.t)
      let dx = e.clientX - last.x
      let dy = e.clientY - last.y
      last = { x: e.clientX, y: e.clientY, t: now }
  const [vx, vy] = MAPPINGS[mapIndex](dx, dy)
  // Convert pixel velocity to normalized steps; lower sensitivity
  const k = 1 / 3000 // lower sensitivity (smaller = slower)
      setCursor(c => ({
        x: Math.min(1, Math.max(0, c.x + vx * k)),
        y: Math.min(1, Math.max(0, c.y + vy * k)),
      }))
    }

    const onLeave = () => { last = null }

    el.addEventListener('mousemove', onMove)
    el.addEventListener('mouseleave', onLeave)
    return () => {
      el.removeEventListener('mousemove', onMove)
      el.removeEventListener('mouseleave', onLeave)
    }
  }, [mapIndex, running])

  // Click detection: if cursor is close to dot
  const hit = useMemo(() => {
    const dx = cursor.x - dot.x
    const dy = cursor.y - dot.y
    const dist = Math.sqrt(dx*dx + dy*dy)
    return dist < 0.03 // ~3% of screen diagonal tolerance
  }, [cursor, dot])

  // Auto-win when touching: trigger a hit when cursor overlaps the target
  useEffect(() => {
    if (!running) return
    if (hit) {
      handleHit()
    }
  }, [hit, running])

  const handleHit = () => {
    // Score and move the target slightly (minor change)
    setScore(s => s + 1)
    setDot(d => randomNearby(d, 0.08)) // move within ~8% of arena
  }

  const startGame = () => {
    setScore(0)
    setTimeLeft(30)
    setRunning(true)
    setCursor({ x: 0.5, y: 0.5 })
    setDot({ x: Math.random(), y: Math.random() })
  }

  const submitScore = async () => {
    try {
      const saved = await postScore(name || 'Player', score)
      const list = await fetchScores()
      setBoard(list)
    } catch {}
  }

  // Compute pixel positions
  const dims = useArenaSize(arenaRef)
  const dotPx = { left: dot.x * dims.w, top: dot.y * dims.h }
  const cursorPx = { left: cursor.x * dims.w, top: cursor.y * dims.h }

  return (
    <div className="fullscreen">
      <div className="header">
        <div className="hud">
          <strong>Chaos Pointer</strong>
          <span>Time: {timeLeft}s</span>
          <span>Score: {score}</span>
          <span>Mode: {mapIndex + 1}/{MAPPINGS.length}</span>
        </div>
        <div className="hud">
          <input value={name} onChange={e => setName(e.target.value)} placeholder="Name" className="btn" />
          <button className="btn" onClick={startGame}>{running ? 'Restart' : 'Start'}</button>
          {!running && score > 0 && <button className="btn" onClick={submitScore}>Submit Score</button>}
        </div>
      </div>
  <div ref={arenaRef} className="arena">
        {/* Render the target dot */}
        <div className="dot" style={{ left: dotPx.left, top: dotPx.top }} />
        {/* Render the controlled cursor indicator */}
        <div className="dot" style={{ left: cursorPx.left, top: cursorPx.top, background:'#4ade80', boxShadow:'0 0 0 3px rgba(74,222,128,0.35), 0 8px 24px rgba(74,222,128,0.35)' }} />

        {/* Leaderboard */}
        <div className="leaderboard">
          <h3>Leaderboard (Top 10)</h3>
          <ul>
            {board.map((b, i) => (
              <li key={i}><span>{b.name}</span><span>{b.score}</span></li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  )
}

function useArenaSize(ref) {
  const [size, setSize] = useState({ w: 1, h: 1 })
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const ro = new ResizeObserver(() => {
      const rect = el.getBoundingClientRect()
      setSize({ w: rect.width, h: rect.height })
    })
    ro.observe(el)
    const rect = el.getBoundingClientRect()
    setSize({ w: rect.width, h: rect.height })
    return () => ro.disconnect()
  }, [ref])
  return size
}

function randomNearby(pos, radius = 0.08) {
  const clamp = (v) => Math.min(1, Math.max(0, v))
  const jitter = () => (Math.random() * 2 - 1) * radius
  let nx = clamp(pos.x + jitter())
  let ny = clamp(pos.y + jitter())
  // If barely moved, nudge again once
  if (Math.hypot(nx - pos.x, ny - pos.y) < radius * 0.25) {
    nx = clamp(pos.x + jitter())
    ny = clamp(pos.y + jitter())
  }
  return { x: nx, y: ny }
}
