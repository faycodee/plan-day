// Small charts in plain SVG, coloured by the theme (accent = the data, line = the grid, muted = the text).
// Time runs right → left, like the week at the top: the oldest day on the right, today on the left.
import { useLayoutEffect, useRef, useState } from 'react'

function useWidth(ref) {
  const [w, setW] = useState(0)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    setW(el.clientWidth)
    const ro = new ResizeObserver(([e]) => setW(Math.round(e.contentRect.width)))
    ro.observe(el)
    return () => ro.disconnect()
  }, [ref])
  return w
}

// a column with a 4px round top and a square foot
const column = (cx, top, bottom, w) => {
  const h = bottom - top
  if (h <= 0.5) return ''
  const r = Math.min(4, w / 2, h), l = cx - w / 2, rr = cx + w / 2
  return `M${l},${bottom}V${top + r}Q${l},${top} ${l + r},${top}H${rr - r}Q${rr},${top} ${rr},${top + r}V${bottom}Z`
}

// One value per day. items: [{ key, v, tip: [value text, day text], x: short day text }]
// target: { v, label } a darker line, its value in the number column on the right
// Hover, tap or the arrow keys show a day's numbers; every number is also in the table under the page.
export function Columns({ items, max, ticks, target, label, height = 168 }) {
  const box = useRef(null), W = useWidth(box)
  const [at, setAt] = useState(null)
  const padR = 38, padL = 4, padT = 34, padB = 22, n = items.length
  const pw = Math.max(0, W - padR - padL), ph = height - padT - padB
  const band = n ? pw / n : 0, gap = band > 8 ? 2 : band > 4 ? 1 : 0.5, bw = Math.min(24, Math.max(1, band - gap))
  const x = i => W - padR - (i + 0.5) * band
  const y = v => padT + ph - (Math.min(Math.max(v, 0), max) / max) * ph
  const pick = clientX => {
    const r = box.current.getBoundingClientRect(), i = Math.floor((r.right - padR - clientX) / band)
    setAt(i >= 0 && i < n ? i : null)
  }
  const key = e => {
    const last = n - 1, cur = at ?? last
    const next = { ArrowLeft: Math.min(last, cur + 1), ArrowRight: Math.max(0, cur - 1), Home: 0, End: last }[e.key]
    if (next !== undefined) { e.preventDefault(); setAt(next) }
  }
  const tipX = at === null ? 0 : Math.min(Math.max(x(at), 70), W - 70)
  const marks = n <= 1 ? [0] : n < 7 ? [0, n - 1] : [0, Math.floor((n - 1) / 2), n - 1]

  return (
    <div ref={box} className="relative touch-pan-y select-none rounded-lg" tabIndex={0} role="img" aria-label={label}
      onPointerMove={e => pick(e.clientX)} onPointerDown={e => pick(e.clientX)} onPointerLeave={e => e.pointerType === 'mouse' && setAt(null)}
      onFocus={() => setAt(a => a ?? n - 1)} onBlur={() => setAt(null)} onKeyDown={key}>
      {W > 0 && (
        <svg width={W} height={height} className="block" style={{ direction: 'ltr' }} aria-hidden="true">
          {at !== null && <rect x={x(at) - band / 2} y={padT - 4} width={band} height={ph + 4} rx="3" className="fill-sunk" />}
          {ticks.filter(t => !target || Math.abs(y(t.v) - y(target.v)) > 12).map(t => (
            <g key={t.v}>
              <line x1={padL} x2={W - padR} y1={y(t.v)} y2={y(t.v)} className="stroke-line" strokeWidth="1" />
              <text x={W - padR + 6} y={y(t.v)} dy="0.32em" className="fill-muted num" fontSize="10.5">{t.label}</text>
            </g>
          ))}
          {items.map((it, i) => <path key={it.key} d={column(x(i), y(it.v), y(0), bw)} className="fill-accent" opacity={at === null || at === i ? 1 : 0.55} />)}
          {target && (
            <g>
              <line x1={padL} x2={W - padR} y1={y(target.v)} y2={y(target.v)} className="stroke-ink" strokeOpacity="0.55" strokeWidth="1" />
              <text x={W - padR + 6} y={y(target.v)} dy="0.32em" className="fill-ink num" fontSize="10.5" fontWeight="700">{target.label}</text>
            </g>
          )}
          {marks.map(i => (
            <text key={i} x={i === 0 ? x(0) + bw / 2 : i === n - 1 && n > 1 ? x(i) - bw / 2 : x(i)} y={height - 6}
              textAnchor={i === 0 ? 'end' : i === n - 1 && n > 1 ? 'start' : 'middle'} className="fill-muted num" fontSize="10.5">{items[i].x}</text>
          ))}
        </svg>
      )}
      {at !== null && items[at] && (
        <div className="absolute top-0 -translate-x-1/2 pointer-events-none bg-ink text-surface rounded-lg px-2.5 py-1 text-center shadow-md whitespace-nowrap" style={{ left: tipX }}>
          <b className="block text-[13.5px] leading-tight">{items[at].tip[0]}</b>
          <span className="block text-[11.5px] opacity-80 leading-tight">{items[at].tip[1]}</span>
        </div>
      )}
    </div>
  )
}

// a name, a bar and a figure per row (the share of times you did it)
export function Meters({ rows }) {
  return (
    <ul className="flex flex-col gap-2.5">
      {rows.map(r => {
        const p = r.total ? r.done / r.total : 0
        return (
          <li key={r.key} className="grid grid-cols-[72px_minmax(0,1fr)_92px] items-center gap-3">
            <span className="text-[13.5px] font-semibold truncate">{r.name}</span>
            <span className="h-2 rounded-full bg-accent-soft" aria-hidden="true"><i className="block h-full rounded-full bg-accent" style={{ width: `${p * 100}%` }} /></span>
            <span className="text-[13px] text-muted text-left"><span dir="ltr">{r.done}/{r.total}</span> · <b className="text-ink" dir="ltr">{Math.round(p * 100)}%</b></span>
          </li>
        )
      })}
    </ul>
  )
}

// a tiny line: the first value on the right, the last on the left with a dot
export function Spark({ values, width = 84, height = 30 }) {
  if (values.length < 2) return <span style={{ width }} className="flex-none" />
  const lo = Math.min(...values), hi = Math.max(...values), span = hi - lo || 1, n = values.length
  const px = i => width - 5 - (i / (n - 1)) * (width - 10)
  const py = v => (hi === lo ? height / 2 : height - 5 - ((v - lo) / span) * (height - 10))
  const d = values.map((v, i) => `${i ? 'L' : 'M'}${px(i).toFixed(1)},${py(v).toFixed(1)}`).join('')
  return (
    <svg width={width} height={height} aria-hidden="true" className="flex-none overflow-visible">
      <path d={d} fill="none" className="stroke-accent" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={px(n - 1)} cy={py(values[n - 1])} r="4" className="fill-accent stroke-surface" strokeWidth="2" />
    </svg>
  )
}
