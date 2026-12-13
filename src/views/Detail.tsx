import { Pencil } from 'lucide-react'
import { balance, kmPerLiter, owed, PARTS, summarize } from '../lib/calc'
import type { Kind } from '../lib/entry'
import { money } from '../lib/format'
import { ENT_LABEL, FK, payOf, type Data, type EntCol, type Tx } from '../lib/types'
import { payText } from './Lists'
import { Sheet } from '../ui/Sheet'
import { Dot, Split } from '../ui/Split'
import { KIND_ICON, Ledger } from '../ui/TxRow'

const QUICK: Record<EntCol, [Kind, string][]> = {
  jobs: [['in', 'เที่ยว'], ['fuel', 'น้ำมัน'], ['other', 'รายจ่าย']],
  trucks: [['fuel', 'น้ำมัน'], ['fix', 'ซ่อมรถ'], ['in', 'เที่ยว']],
  people: [['work', 'ลงวัน'], ['wage', 'จ่าย'], ['adv', 'เบิก'], ['ret', 'รับคืน']],
}

const dm = (s: string) => { const [, m, d] = s.split('-'); return `${+d}/${+m}` }

/** สมุดรถ: 1 แถว = 1 เที่ยว เหมือนสมุดที่จดกันอยู่ */
function Book({ d, truck, onTx }: { d: Data; truck: string; onTx: (t: Tx) => void }) {
  const who = (id?: string) => d.people.find(p => p.id === id)?.name ?? ''
  const fuelOf = new Map(d.tx.filter(t => t.trip).map(t => [t.trip!, t]))
  const rows = d.tx.filter(t => t.truck === truck && ((t.type === 'in' && t.tons) || (t.cat === 'fuel' && !t.trip)))
    .sort((a, b) => a.date.localeCompare(b.date) || a.at - b.at)
    .map(t => {
      const f = t.type === 'in' ? fuelOf.get(t.id) : t
      return { t, tons: t.type === 'in' ? t.tons ?? 0 : 0, liters: f?.liters ?? 0, fuel: f?.amount ?? 0 }
    })
  if (!rows.length) return null
  const sum = (k: 'tons' | 'liters' | 'fuel') => rows.reduce((a, r) => a + r[k], 0)
  const n = (v: number, dg = 0) => (v ? money(v, dg) : '')
  return <>
    <h3>สมุดรถ</h3>
    <div className="panel book"><div className="scroll">
      <table>
        <thead><tr><th>วันที่</th><th>ตัน</th><th>ลิตร</th><th>น้ำมัน</th><th>คีบ</th><th>ตัด</th></tr></thead>
        <tbody>{rows.map(({ t, tons, liters, fuel }) => (
          <tr key={t.id} tabIndex={0} onClick={() => onTx(t)} onKeyDown={e => e.key === 'Enter' && onTx(t)}>
            <td>{dm(t.date)}</td><td>{n(tons, 3)}</td><td>{n(liters)}</td><td>{n(fuel)}</td><td>{who(t.loader)}</td><td>{who(t.cutter)}</td>
          </tr>
        ))}</tbody>
        <tfoot><tr><th>รวม</th><th>{n(sum('tons'), 3)}</th><th>{n(sum('liters'))}</th><th>{n(sum('fuel'))}</th><th colSpan={2}>{rows.filter(r => r.tons).length} เที่ยว</th></tr></tfoot>
      </table>
    </div></div>
  </>
}

export function Detail({ col, id, d, onClose, onAdd, onEdit, onTx, onToggleJob }: {
  col: EntCol; id: string; d: Data; onClose: () => void; onAdd: (k: Kind) => void; onEdit: () => void; onTx: (t: Tx) => void; onToggleJob: () => void
}) {
  const e = d[col].find(x => x.id === id)
  if (!e) return null
  const list = d.tx.filter(t => t[FK[col]] === id || (col === 'people' && (t.cutter === id || t.loader === id)))
  const s = summarize(list)
  const crew = col === 'people' ? balance(d.tx, id) : null
  const person = col === 'people' ? d.people.find(p => p.id === id) : undefined
  const debt = col === 'people' ? owed(d.tx, id) : 0
  const job = col === 'jobs' ? d.jobs.find(j => j.id === id) : undefined
  const sub = person ? payText(person) : job ? [job.owner, job.mill && `ส่ง ${job.mill}`].filter(Boolean).join(' ') : 'kind' in e ? e.kind : 'role' in e ? e.role : ''
  const line = (k: string, v: string, dot?: string) => <div key={k}><dt>{dot && <Dot k={dot} />}{k}</dt><dd>{v}</dd></div>
  const km = col === 'trucks' ? kmPerLiter(d.tx, id) : null

  const repairs = new Map<string, number>()
  if (col === 'trucks') for (const t of list) if (t.cat === 'fix') repairs.set(t.part ?? 'ไม่ระบุหมวด', (repairs.get(t.part ?? 'ไม่ระบุหมวด') ?? 0) + t.amount)
  const advs = new Map<string, number>()
  if (col === 'jobs') for (const t of list) if (t.type === 'adv') advs.set(t.person!, (advs.get(t.person!) ?? 0) + t.amount)

  return (
    <Sheet title={e.name} onClose={onClose}>
      {col === 'people'
        ? <div className="bank"><span className="bank-top"><b>{e.name}</b><small>{sub}</small></span>
            <span className="bank-mid"><small>{crew!.net < 0 ? 'ติดเงินอยู่ (เบิกเกินค่าแรง)' : 'คงเหลือต้องจ่าย'}</small>฿ {money(Math.abs(crew!.net))}</span>
            <span className="bank-end"><span>ค่าแรงค้าง {money(crew!.due)}</span><span>เงินเบิกค้าง {money(debt)}</span></span></div>
        : <div className="bank"><span className="bank-top"><b>{e.name}</b><small>{money(s.tons, 1)} ตัน</small></span><span className="bank-mid"><small>{s.win < 0 ? 'ขาดทุน' : 'กำไร'}</small>฿ {money(Math.abs(s.win))}</span><Split sum={s} /><span className="bank-end"><span>{sub}</span></span></div>}

      <div className="quick">
        {QUICK[col].filter(([k]) => (k !== 'ret' || debt > 0) && (k !== 'work' || payOf(person) !== 'ton')).map(([k, t]) => {
          const Icon = KIND_ICON[k]
          return <button key={k} onClick={() => onAdd(k)}><span><Icon size={17} /></span>{t}</button>
        })}
      </div>

      <dl className="panel lines">
        {col === 'people' ? <>
          {crew!.days > 0 && line(`ทำงาน ${money(crew!.days, 1)} วัน`, money(list.filter(t => t.type === 'work').reduce((a, t) => a + t.amount, 0)))}
          {crew!.tons > 0 && line(`ตัด/คีบ ${money(crew!.tons, 3)} ตัน`, money(crew!.earned - list.filter(t => t.type === 'work').reduce((a, t) => a + t.amount, 0)))}
          {line('จ่ายค่าแรงแล้ว', crew!.paid ? `−${money(crew!.paid)}` : '0')}
          {line('เงินเบิกค้าง', debt ? `−${money(debt)}` : '0')}
          <div className="t"><dt>{crew!.net < 0 ? 'ติดเงินอยู่' : 'คงเหลือต้องจ่าย'}</dt><dd>{money(Math.abs(crew!.net))}</dd></div>
          {line('เบิกไปทั้งหมด', money(s.adv))}
          {line('ค่าแรงอื่นที่จ่าย', money(list.filter(t => t.type === 'wage' && !t.settle).reduce((a, t) => a + t.amount, 0)))}
        </> : <>
          {line(`รายรับ ${s.trips} เที่ยว ${money(s.tons)} ตัน`, money(s.in), 'win')}
          {PARTS.filter(([k]) => s[k]).map(([k, t]) => line(k === 'fuel' && s.liters ? `${t} ${money(s.liters, 0)} ลิตร` : t, money(s[k]), k))}
          {s.tons > 0 && line('ต้นทุนต่อตัน', `${money(s.out / s.tons, 0)} บาท`)}
          {km !== null && line('กินน้ำมัน', `${money(km, 1)} กม./ลิตร`)}
        </>}
      </dl>

      {col === 'trucks' && <Book d={d} truck={id} onTx={onTx} />}
      {repairs.size > 0 && <><h3>ค่าซ่อมแยกหมวด</h3><dl className="panel lines">{[...repairs].sort((a, b) => b[1] - a[1]).map(([k, v]) => line(k, money(v)))}</dl></>}
      {advs.size > 0 && <><h3>เบิกล่วงหน้าในงานนี้</h3><dl className="panel lines">{[...advs].map(([p, v]) => line(d.people.find(x => x.id === p)?.name ?? '', money(v)))}</dl></>}

      <div className="acts">
        <button className="btn alt grow" onClick={onEdit}><Pencil size={17} />แก้ไข{ENT_LABEL[col]}</button>
        {job && <button className="btn alt grow" onClick={onToggleJob}>{job.done ? 'เปิดงานอีกครั้ง' : 'ปิดงาน'}</button>}
      </div>
      <h3>ประวัติ</h3>
      {list.length ? <Ledger list={list} d={d} onOpen={onTx} /> : <p className="soft">ยังไม่มีรายการ</p>}
    </Sheet>
  )
}
