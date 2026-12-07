import { Pencil } from 'lucide-react'
import { kmPerLiter, owed, PARTS, summarize } from '../lib/calc'
import type { Kind } from '../lib/entry'
import { money } from '../lib/format'
import { ENT_LABEL, FK, type Data, type EntCol, type Tx } from '../lib/types'
import { Sheet } from '../ui/Sheet'
import { Dot, Split } from '../ui/Split'
import { KIND_ICON, Ledger } from '../ui/TxRow'

const QUICK: Record<EntCol, [Kind, string][]> = {
  jobs: [['in', 'รายรับ'], ['fuel', 'น้ำมัน'], ['other', 'รายจ่าย']],
  trucks: [['fuel', 'น้ำมัน'], ['fix', 'ซ่อมรถ'], ['in', 'รายรับ']],
  people: [['adv', 'เบิกเพิ่ม'], ['wage', 'จ่ายค่าแรง'], ['ret', 'รับคืน']],
}

export function Detail({ col, id, d, onClose, onAdd, onEdit, onTx, onToggleJob }: {
  col: EntCol; id: string; d: Data; onClose: () => void; onAdd: (k: Kind) => void; onEdit: () => void; onTx: (t: Tx) => void; onToggleJob: () => void
}) {
  const e = d[col].find(x => x.id === id)
  if (!e) return null
  const list = d.tx.filter(t => t[FK[col]] === id)
  const s = summarize(list)
  const debt = col === 'people' ? owed(d.tx, id) : 0
  const job = col === 'jobs' ? d.jobs.find(j => j.id === id) : undefined
  const sub = job ? [job.owner, job.mill && `ส่ง ${job.mill}`].filter(Boolean).join(' ') : 'kind' in e ? e.kind : 'role' in e ? e.role : ''
  const line = (k: string, v: string, dot?: string) => <div key={k}><dt>{dot && <Dot k={dot} />}{k}</dt><dd>{v}</dd></div>
  const km = col === 'trucks' ? kmPerLiter(d.tx, id) : null

  const repairs = new Map<string, number>()
  if (col === 'trucks') for (const t of list) if (t.cat === 'fix') repairs.set(t.part ?? 'ไม่ระบุหมวด', (repairs.get(t.part ?? 'ไม่ระบุหมวด') ?? 0) + t.amount)
  const advs = new Map<string, number>()
  if (col === 'jobs') for (const t of list) if (t.type === 'adv') advs.set(t.person!, (advs.get(t.person!) ?? 0) + t.amount)

  return (
    <Sheet title={e.name} onClose={onClose}>
      {col === 'people'
        ? <div className="bank"><span className="bank-top"><b>{e.name}</b><small>{sub}</small></span><span className="bank-mid"><small>เงินเบิกค้างหัก</small>฿ {money(debt)}</span></div>
        : <div className="bank"><span className="bank-top"><b>{e.name}</b><small>{money(s.tons, 1)} ตัน</small></span><span className="bank-mid"><small>{s.win < 0 ? 'ขาดทุน' : 'กำไร'}</small>฿ {money(Math.abs(s.win))}</span><Split sum={s} /><span className="bank-end"><span>{sub}</span></span></div>}

      <div className="quick">
        {QUICK[col].filter(([k]) => k !== 'ret' || debt > 0).map(([k, t]) => {
          const Icon = KIND_ICON[k]
          return <button key={k} onClick={() => onAdd(k)}><span><Icon size={17} /></span>{t}</button>
        })}
      </div>

      <dl className="panel lines">
        {col === 'people' ? <>
          {line('เบิกไปทั้งหมด', money(s.adv))}{line('หักและคืนแล้ว', money(s.adv - debt))}{line('ค่าแรงสะสม', money(s.wage))}
        </> : <>
          {line(`รายรับ ${s.trips} เที่ยว ${money(s.tons)} ตัน`, money(s.in), 'win')}
          {PARTS.filter(([k]) => s[k]).map(([k, t]) => line(k === 'fuel' && s.liters ? `${t} ${money(s.liters, 0)} ลิตร` : t, money(s[k]), k))}
          {s.tons > 0 && line('ต้นทุนต่อตัน', `${money(s.out / s.tons, 0)} บาท`)}
          {km !== null && line('กินน้ำมัน', `${money(km, 1)} กม./ลิตร`)}
        </>}
      </dl>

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
