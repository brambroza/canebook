import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight } from 'lucide-react'
import { useState } from 'react'
import { PARTS, summarize } from '../lib/calc'
import { daysAgo, money } from '../lib/format'
import { buckets, prevRange, rangeOf, rangeText, within, type Mode } from '../lib/range'
import type { Data } from '../lib/types'
import { Chart, Donut } from '../ui/Chart'
import { Report } from './Report'

const NAME = { week: 'สัปดาห์', month: 'เดือน', all: 'ทั้งหมด' } as const

export function Stats({ d }: { d: Data }) {
  const [mode, setMode] = useState<Mode>('month')
  const [back, setBack] = useState(0)
  const today = daysAgo(0)
  const r = rangeOf(mode, back, d.tx, today)
  const s = summarize(within(d.tx, r))
  const p = mode === 'all' ? null : summarize(within(d.tx, prevRange(mode, back, today)))
  const first = d.tx.reduce((m, t) => (t.date < m ? t.date : m), today)
  const diff = (now: number, old?: number) => {
    if (!old) return null
    const v = Math.round(((now - old) / old) * 100)
    return <em>{v > 0 ? '+' : v < 0 ? '−' : ''}{Math.abs(v)}%<small>{back ? 'จาก' : 'เทียบ'}{NAME[mode]}ก่อน{back ? '' : ' วันเท่ากัน'}</small></em>
  }
  return (
    <>
      <h1 className="sr">สถิติ</h1>
      <div className="seg" role="group" aria-label="ช่วงเวลา">
        {(['week', 'month', 'all'] as const).map(m => <button key={m} aria-pressed={m === mode} onClick={() => { setMode(m); setBack(0) }}>{NAME[m]}</button>)}
      </div>
      <div className="when">
        {mode !== 'all' && <button aria-label={`${NAME[mode]}ก่อนหน้า`} disabled={r.from <= first} onClick={() => setBack(back + 1)}><ChevronLeft /></button>}
        <span>{rangeText(mode, r)}</span>
        {mode !== 'all' && <button aria-label={`${NAME[mode]}ถัดไป`} disabled={back === 0} onClick={() => setBack(back - 1)}><ChevronRight /></button>}
      </div>
      <Chart key={mode + back} data={buckets(d.tx, r)} mode={mode} today={today} />

      <h2>สรุปช่วงนี้</h2>
      <div className="bento">
        <section className="panel ring"><h3>รายจ่าย</h3><Donut pct={s.in ? Math.round((s.out / s.in) * 100) : null} /><p>{s.in ? 'ของรายรับช่วงนี้' : 'ยังไม่มีรายรับช่วงนี้'}</p></section>
        <section className="panel dark"><h3><span className="arr"><ArrowDown size={17} /></span>รายรับ</h3><b>{money(s.in, 0)}</b>{diff(s.in, p?.in)}</section>
        <section className="panel"><h3><span className="arr up"><ArrowUp size={17} /></span>รายจ่าย</h3><b className="bad">{money(s.out, 0)}</b>{diff(s.out, p?.out)}</section>
      </div>
      <section className="panel net"><span>{s.win < 0 ? 'ขาดทุน' : 'กำไร'}</span><b className={s.win < 0 ? 'bad' : ''}>{money(Math.abs(s.win), 0)}</b><span>อ้อย {money(s.tons, 1)} ตัน</span></section>

      <Report d={d} />

      <h2>จ่ายไปกับอะไร</h2>
      <section className="panel parts">
        {PARTS.map(([k, t]) => (
          <div key={k}><span>{t}</span><b>{money(s[k], 0)}</b><i><i style={{ width: `${s.out ? (s[k] / s.out) * 100 : 0}%`, background: `var(--c-${k})` }} /></i></div>
        ))}
      </section>
    </>
  )
}
