import { useEffect, useRef, useState } from 'react'
import Icon from './Icon.jsx'
import { TYPE_STYLE } from './ui.js'
import { placeBlock, withMoves } from '../lib/schedule.js'

const PX = 1.15 // pixels per minute
const HOLD = 280 // touch: hold a block this long (ms) and it follows your finger; a quick swipe still scrolls the page
const lastEnd = blocks => Math.max(...blocks.map(b => b.eM))

// Drag a block (meal, gym, study, cook, wake, sleep) to change its time, with the mouse or a finger.
// Dropped on another block it goes before or after it, and what it covers moves down (see placeBlock).
export default function DayGrid({ P, checks, now, isToday, onOpen, onToggle, onPlace }) {
  const [drag, setDrag] = useState(null) // { id, T }: the block being moved and the minute it is at
  const hold = useRef(null)              // the pointer holding a block
  const justDropped = useRef(0)          // a drop must not also open the block

  const startH = Math.floor(P.blocks[0].sM / 60)
  const endH = Math.ceil((lastEnd(P.blocks) + 10) / 60)
  const live = useRef({}); live.current = { P, onPlace, min: startH * 60, max: endH * 60 }

  useEffect(() => {
    // while a block is held, moving the finger moves the block instead of scrolling the page
    const noScroll = e => { if (hold.current?.on) e.preventDefault() }
    document.addEventListener('touchmove', noScroll, { passive: false })
    return () => { document.removeEventListener('touchmove', noScroll); hold.current?.end() }
  }, [])

  function down(e, x) {
    if (x.lane !== 'act' || e.button > 0 || hold.current || e.target.closest('[data-nodrag]')) return
    const len = x.eM - x.sM
    const s = { id: x.id, s0: x.sM, cx0: e.clientX, cy0: e.clientY, cy: e.clientY, sy0: scrollY, pid: e.pointerId, mouse: e.pointerType === 'mouse', on: false }
    const minute = () => {
      const { min, max } = live.current, t = s.s0 + (s.cy - s.cy0 + scrollY - s.sy0) / PX
      return Math.min(Math.max(Math.round(t / 5) * 5, min), max - len)
    }
    const frame = () => { // follow the finger; near the top or bottom of the screen, scroll the page
      if (hold.current !== s) return
      const top = 130, bottom = innerHeight - 70
      if (s.cy < top) scrollBy(0, -Math.ceil((top - s.cy) / 5))
      else if (s.cy > bottom) scrollBy(0, Math.ceil((s.cy - bottom) / 5))
      const T = minute()
      setDrag(d => (d && d.T === T ? d : { id: s.id, T }))
      s.raf = requestAnimationFrame(frame)
    }
    const begin = () => {
      if (hold.current !== s || s.on) return
      s.on = true
      if (!s.mouse) navigator.vibrate?.(12)
      document.body.style.cursor = 'grabbing'
      frame()
    }
    const move = ev => {
      if (ev.pointerId !== s.pid) return
      s.cy = ev.clientY
      if (s.on) return
      const dx = ev.clientX - s.cx0, dy = ev.clientY - s.cy0
      if (s.mouse) { if (Math.abs(dy) > 4) begin() }
      else if (Math.hypot(dx, dy) > 8) end() // the finger moved before the hold: that is a scroll
    }
    const up = ev => {
      if (ev.pointerId !== s.pid) return
      if (s.on) {
        justDropped.current = Date.now()
        live.current.onPlace?.(placeBlock(live.current.P.blocks, s.id, minute()), s.id)
      }
      end()
    }
    const end = () => {
      clearTimeout(s.timer); cancelAnimationFrame(s.raf)
      removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', end)
      if (hold.current === s) hold.current = null
      document.body.style.cursor = ''
      setDrag(null)
    }
    s.end = end
    hold.current = s
    addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', end)
    if (!s.mouse) s.timer = setTimeout(begin, HOLD)
  }

  // while dragging, show where everything would go
  const V = drag ? withMoves(P, placeBlock(P.blocks, drag.id, drag.T)) : P
  const top = m => (m - startH * 60) * PX
  // blocks keep their time position but never overlap the one above in the same lane
  const last = { act: -1e9, ctx: -1e9 }
  const pos = V.blocks.map(x => {
    let y = top(x.sM); if (y < last[x.lane] + 3) y = last[x.lane] + 3
    let h = (x.eM - x.sM) * PX
    h = x.lane === 'ctx' ? Math.max(h, 30) : Math.max(h, 38)
    last[x.lane] = y + h
    return { x, y, h }
  })
  const H = Math.max(top(Math.max(endH * 60, lastEnd(V.blocks) + 10)), last.act + 8, last.ctx + 8)
  const nowMin = now.getHours() * 60 + now.getMinutes() // the red line (now comes from Home, kept fresh)
  const hours = []; for (let h = startH; h * 60 <= H / PX + startH * 60; h++) hours.push(h)
  const held = drag && pos.find(p => p.x.id === drag.id)

  return (
    <div className="relative isolate mr-[46px] mt-1.5" style={{ height: H }}>
      {hours.map(h => (
        <div key={h} className="absolute inset-x-0 border-t border-line" style={{ top: top(h * 60) }}>
          <span className="num absolute -right-[46px] -top-[9px] w-10 text-left text-[11.5px] text-muted">{String(h % 24).padStart(2, '0')}:00</span>
        </div>
      ))}
      {isToday && nowMin >= startH * 60 && nowMin <= endH * 60 && (
        <div className="absolute inset-x-0 border-t-2 border-bad z-30" style={{ top: top(nowMin) }}>
          <span className="absolute -right-[5px] -top-[5px] w-2 h-2 rounded-full bg-bad" />
        </div>
      )}
      {pos.map(({ x, y, h }) => {
        const done = !!checks[x.id], act = x.lane === 'act', isHeld = drag?.id === x.id
        const lane = act ? 'right-1 w-[calc(70%-8px)] z-20' : 'left-0.5 w-[calc(30%-4px)] z-10'
        const state = isHeld ? '!z-40 shadow-lg ring-2 ring-accent scale-[1.02]' : drag ? 'transition-[top] duration-150 ease-out' : ''
        return (
          <div key={x.id} className={`absolute flex items-stretch rounded-[10px] overflow-hidden border ${lane} ${TYPE_STYLE[x.type]} ${act ? 'select-none' : ''} ${state}`}
            style={{ top: y, height: h, WebkitTouchCallout: act ? 'none' : undefined }}
            onPointerDown={act ? e => down(e, x) : undefined} onContextMenu={act ? e => e.preventDefault() : undefined}>
            {x.check && (
              <button data-nodrag onClick={() => onToggle(x.id)} aria-pressed={done} aria-label={`${x.title}: ${done ? 'مدار' : 'ما مدارش'}`} className="flex-none w-[34px] grid place-items-center">
                <span className={`w-[22px] h-[22px] rounded-full border-[1.8px] border-current grid place-items-center ${done ? 'bg-current' : 'opacity-60'}`}>
                  {done && <Icon name="check" className="w-4 h-4 text-surface" />}
                </span>
              </button>
            )}
            <button onClick={() => Date.now() - justDropped.current > 400 && onOpen(x.id)}
              className={`flex-1 min-w-0 text-right flex flex-col ${act ? 'px-[9px] py-[5px] cursor-grab' : 'px-[7px] py-[5px]'}`}>
              {act ? (
                <span className={`font-semibold leading-tight text-[13.5px] truncate ${done ? 'line-through opacity-60' : ''}`}>
                  <span className="num text-xs opacity-80 ml-1.5">{x.s}</span>{x.title}
                </span>
              ) : (
                <span className="font-semibold text-xs leading-tight break-words"><span className="num block opacity-80">{x.s}</span>{x.title}</span>
              )}
              {h > 44 && x.sub && <span className="text-xs opacity-80 truncate">{x.sub}</span>}
            </button>
          </div>
        )
      })}
      {held && (
        <div className="absolute left-0.5 z-50 num text-[13px] font-bold bg-ink text-surface rounded-lg px-2 py-1 shadow-md pointer-events-none" style={{ top: held.y + 4 }}>
          {held.x.s} – {held.x.e}
        </div>
      )}
    </div>
  )
}
