import { useState } from 'react'
import { PARTS, profitBy, type Group } from '../lib/calc'
import { money } from '../lib/format'
import type { Data } from '../lib/types'
import { Dot, Split } from '../ui/Split'

const TABS: [Group, string][] = [['job', 'ต่องาน'], ['month', 'ต่อเดือน'], ['season', 'ต่อฤดู']]

/** กำไรขาดทุน แตะแถวเพื่อดูว่ารับจ่ายอะไรบ้าง */
export function Report({ d }: { d: Data }) {
  const [g, setG] = useState<Group>('season')
  const [open, setOpen] = useState<string | null>(null)
  const rows = profitBy(d, g)
  return (
    <section>
      <h2 className="with">กำไรขาดทุน</h2>
      <div className="seg" role="group" aria-label="สรุปตาม">
        {TABS.map(([k, t]) => <button key={k} aria-pressed={k === g} onClick={() => { setG(k); setOpen(null) }}>{t}</button>)}
      </div>
      {g === 'season' && <p className="soft note-s">ฤดูนับตั้งแต่ 1 ตุลาคม ถึง 30 กันยายนปีถัดไป</p>}
      <div className="panel pl">
        {rows.map(r => {
          const s = r.sum, on = open === r.key
          return (
            <div key={r.key || 'none'} className="pl-row">
              <button aria-expanded={on} onClick={() => setOpen(on ? null : r.key)}>
                <span><b>{r.label}</b>{r.done && <i className="tag">ปิดแล้ว</i>}<small>รับ {money(s.in, 0)} จ่าย {money(s.out, 0)}{s.tons > 0 && `, ${money(s.tons, 1)} ตัน`}</small></span>
                <span className={`pl-num ${s.win < 0 ? 'bad' : ''}`}><small>{s.win < 0 ? 'ขาดทุน' : 'กำไร'}</small>{money(Math.abs(s.win), 0)}</span>
              </button>
              {on && <div className="pl-more">
                <Split sum={s} />
                <dl>
                  <div><dt><Dot k="win" />รายรับ {s.trips} เที่ยว</dt><dd>{money(s.in)}</dd></div>
                  {PARTS.filter(([k]) => s[k]).map(([k, t]) => <div key={k}><dt><Dot k={k} />{t}</dt><dd>−{money(s[k])}</dd></div>)}
                  {s.tons > 0 && <div><dt>ต้นทุนต่อตัน / กำไรต่อตัน</dt><dd>{money(s.out / s.tons, 0)} / {money(s.win / s.tons, 0)}</dd></div>}
                  {s.in > 0 && <div><dt>กำไรเป็น % ของรายรับ</dt><dd>{money((s.win / s.in) * 100, 1)}%</dd></div>}
                </dl>
              </div>}
            </div>
          )
        })}
        {!rows.length && <p className="soft">ยังไม่มีรายการ</p>}
      </div>
    </section>
  )
}
