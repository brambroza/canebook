import { useEffect, useRef, useState } from 'react'
import { money } from '../lib/format'
import { axisText, bucketText, type Bucket, type Mode } from '../lib/range'

type Pt = [number, number]

/** เส้นโค้งที่ไม่เลยค่าจริง (monotone cubic) ยอดกราฟจึงเท่ากับตัวเลข */
function curve(p: Pt[]) {
  if (p.length < 2) return ''
  const s = p.slice(1).map((b, i) => (b[1] - p[i][1]) / (b[0] - p[i][0]))
  const m = p.map((_, i) => {
    if (i === 0) return s[0]
    if (i === p.length - 1) return s[i - 1]
    return s[i - 1] * s[i] <= 0 ? 0 : (2 * s[i - 1] * s[i]) / (s[i - 1] + s[i])
  })
  return p.slice(1).reduce((d, b, i) => {
    const a = p[i], h = (b[0] - a[0]) / 3
    return `${d}C${a[0] + h},${a[1] + m[i] * h} ${b[0] - h},${b[1] - m[i + 1] * h} ${b[0]},${b[1]}`
  }, `M${p[0]}`)
}

export function Chart({ data, mode, today }: { data: Bucket[]; mode: Mode; today: string }) {
  const ref = useRef<SVGSVGElement>(null)
  const [w, setW] = useState(320)
  const live = data.filter(b => b.key <= today || b.in || b.out)
  const [at, setAt] = useState<number | null>(null)
  useEffect(() => {
    const ro = new ResizeObserver(([e]) => setW(e.contentRect.width))
    ro.observe(ref.current!)
    return () => ro.disconnect()
  }, [])

  const H = 190, L = 20, T = 34, B = 34
  const max = Math.max(1, ...data.map(b => Math.max(b.in, b.out)))
  const X = (i: number) => (data.length < 2 ? w / 2 : L + (i * (w - 2 * L)) / (data.length - 1))
  const Y = (v: number) => T + (1 - v / max) * (H - T - B)
  const busiest = live.reduce((best, b, i) => (b.in >= live[best].in ? i : best), 0)
  const sel = Math.min(at ?? busiest, live.length - 1)
  const b = live[sel]
  const step = Math.ceil(data.length / (w < 420 ? 7 : 10))
  const tip = b ? money(b.in, 0) : ''
  const tw = tip.length * 8 + 20
  const move = (clientX: number) => {
    const x = clientX - ref.current!.getBoundingClientRect().left
    setAt(Math.max(0, Math.min(live.length - 1, Math.round(((x - L) / (w - 2 * L)) * (data.length - 1)))))
  }

  return (
    <div className="chart">
      <p aria-live="polite">{b && <><b>{bucketText(b.key)}</b><span><i className="ln" />รับ {money(b.in, 0)}</span><span><i className="ln out" />จ่าย {money(b.out, 0)}</span></>}</p>
      <svg ref={ref} height={H} tabIndex={0} role="img" aria-label="กราฟรับและจ่าย ใช้ปุ่มซ้ายขวาเพื่อดูแต่ละช่วง"
        onPointerDown={e => move(e.clientX)} onPointerMove={e => { if (e.buttons || e.pointerType === 'mouse') move(e.clientX) }}
        onKeyDown={e => { const k = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (k) { e.preventDefault(); setAt(Math.max(0, Math.min(live.length - 1, sel + k))) } }}>
        {[0, .5, 1].map(g => <line key={g} x1={L} x2={w - L} y1={Y(g * max)} y2={Y(g * max)} stroke="#fff" strokeOpacity=".13" />)}
        <path d={curve(live.map((v, i) => [X(i), Y(v.out)]))} fill="none" stroke="#ff6a55" strokeWidth="1.8" strokeDasharray="4 4" />
        <path d={curve(live.map((v, i) => [X(i), Y(v.in)]))} fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" />
        {data.map((v, i) => i % step === 0 && <text key={v.key} x={mode === 'all' && i === 0 ? 14 : X(i)} y={H - 8} textAnchor={mode === 'all' && i === 0 ? 'start' : mode === 'all' && i === data.length - 1 ? 'end' : 'middle'} fill="#a8a8a8" fontSize="13">{axisText(v.key, mode)}</text>)}
        {b && <>
          <circle cx={X(sel)} cy={Y(b.in)} r="6" fill="#ef3b24" stroke="#fff" strokeWidth="2.5" />
          <g transform={`translate(${Math.max(tw / 2 + 4, Math.min(w - tw / 2 - 4, X(sel)))},${Y(b.in) - 22})`}>
            <rect x={-tw / 2} y="-11" width={tw} height="23" rx="11.5" fill="#fff" /><text y="5" textAnchor="middle" fontSize="13" fontWeight="600" fill="#000">{tip}</text>
          </g>
        </>}
      </svg>
    </div>
  )
}

export function Donut({ pct }: { pct: number | null }) {
  const R = 46, C = 2 * Math.PI * R
  const v = Math.min(1, (pct ?? 0) / 100)
  return (
    <svg className="donut" viewBox="0 0 120 120" role="img" aria-label={pct === null ? 'ยังไม่มีรายรับ' : `รายจ่าย ${pct}% ของรายรับ`}>
      <circle cx="60" cy="60" r={R} fill="none" stroke="var(--line)" strokeWidth="13" />
      {v > 0 && <circle cx="60" cy="60" r={R} fill="none" stroke={pct! > 100 ? 'var(--bad)' : 'var(--inv)'} strokeWidth="13" strokeLinecap="round" strokeDasharray={`${v * C} ${C}`} transform="rotate(-90 60 60)" />}
      <text x="60" y="68" textAnchor="middle" fontSize="23" fontWeight="700" fill="var(--ink)">{pct === null ? '–' : `${pct}%`}</text>
    </svg>
  )
}
