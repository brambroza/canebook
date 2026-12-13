import { Plus } from 'lucide-react'
import type { ReactNode } from 'react'
import { balance, inPeriod, kmPerLiter, PARTS, summarize, type Period, type Sum } from '../lib/calc'
import { money } from '../lib/format'
import { PAY_TYPES, payOf, type Data, type EntCol } from '../lib/types'
import { Dot, Split } from '../ui/Split'

const Periods = ({ value, onChange }: { value: Period; onChange: (p: Period) => void }) => (
  <div className="seg" role="group" aria-label="ช่วงเวลา">
    {([['week', '7 วัน'], ['month', 'เดือนนี้'], ['all', 'ทั้งหมด']] as const).map(([p, t]) =>
      <button key={p} aria-pressed={p === value} onClick={() => onChange(p)}>{t}</button>)}
  </div>
)

type P = { d: Data; onOpen: (c: EntCol, id: string) => void; onNew: (c: EntCol) => void }

const Head = ({ title, add, onAdd }: { title: string; add: string; onAdd: () => void }) =>
  <div className="head"><h1>{title}</h1><button className="btn" onClick={onAdd}><Plus size={18} />{add}</button></div>

const Legend = () => <p className="legend">{[...PARTS, ['win', 'กำไร'] as const].map(([k, t]) => <span key={k}><Dot k={k} />{t}</span>)}</p>

const Card = ({ name, sub, sum, onClick, children }: { name: ReactNode; sub?: string; sum: Sum; onClick: () => void; children: ReactNode }) => (
  <button className="panel card" onClick={onClick}>
    <span className="card-top">
      <span><b>{name}</b><small>{sub}</small></span>
      <span className={`card-num ${sum.win < 0 ? 'bad' : ''}`}><small>{sum.win < 0 ? 'ขาดทุน' : 'กำไร'}</small>{money(Math.abs(sum.win), 0)}</span>
    </span>
    {sum.in + sum.out > 0 && <Split sum={sum} />}
    <span className="facts">{children}</span>
  </button>
)

export function Jobs({ d, onOpen, onNew }: P) {
  const list = d.jobs.map(j => ({ ...j, s: summarize(d.tx.filter(t => t.job === j.id)) })).sort((a, b) => Number(a.done ?? 0) - Number(b.done ?? 0) || b.s.in - a.s.in)
  const rest = summarize(d.tx.filter(t => !t.job))
  return (
    <>
      <Head title="กำไรแต่ละงาน" add="เพิ่มงาน" onAdd={() => onNew('jobs')} />
      {list.length ? <Legend /> : <p className="empty">ยังไม่มีงาน เพิ่มงานแรก เช่น “แปลงหนองบัว 40 ไร่” แล้วรายรับรายจ่ายจะแยกให้เอง</p>}
      {list.map(j => (
        <Card key={j.id} name={<>{j.name}{j.done && <i className="tag">ปิดแล้ว</i>}</>} sub={[j.owner, j.mill && `ส่ง ${j.mill}`].filter(Boolean).join(' ')} sum={j.s} onClick={() => onOpen('jobs', j.id)}>
          <span><b>{money(j.s.tons, 1)}</b> ตัน</span><span>จ่าย <b>{money(j.s.out, 0)}</b></span>{j.s.tons > 0 && <span>กำไร <b>{money(j.s.win / j.s.tons, 0)}</b>/ตัน</span>}
        </Card>
      ))}
      {rest.in + rest.out > 0 && <p className="soft">รายการส่วนกลางที่ไม่ผูกงาน: รับ {money(rest.in, 0)} จ่าย {money(rest.out, 0)}</p>}
    </>
  )
}

export function Trucks({ d, onOpen, onNew, period, setPeriod }: P & { period: Period; setPeriod: (p: Period) => void }) {
  const list = d.trucks.map(t => ({ ...t, s: summarize(d.tx.filter(x => x.truck === t.id && inPeriod(x, period))) })).sort((a, b) => b.s.win - a.s.win)
  return (
    <>
      <Head title="รถแต่ละคัน" add="เพิ่มรถ" onAdd={() => onNew('trucks')} />
      {list.length ? <><Periods value={period} onChange={setPeriod} /><Legend /></> : <p className="empty">ยังไม่มีรถ เพิ่มทะเบียนรถ 10 ล้อหรือรถพ่วงคันแรก</p>}
      {list.map(t => {
        const km = kmPerLiter(d.tx, t.id)
        return (
          <Card key={t.id} name={t.name} sub={`${t.kind} ${t.s.trips} เที่ยว ${money(t.s.tons, 1)} ตัน`} sum={t.s} onClick={() => onOpen('trucks', t.id)}>
            <span>น้ำมัน <b>{money(t.s.fuel, 0)}</b></span><span>ซ่อม <b>{money(t.s.fix, 0)}</b></span>{km !== null && <span><b>{money(km, 1)}</b> กม./ลิตร</span>}
          </Card>
        )
      })}
    </>
  )
}

export const payText = (p: { pay?: string; rate?: number; role?: string }) => {
  const t = PAY_TYPES.find(x => x[0] === payOf(p as never))!
  return [p.role, p.rate ? `${t[1]} ${money(p.rate)} ${t[2]}` : 'ยังไม่ตั้งค่าแรง'].filter(Boolean).join(', ')
}

export function People({ d, onOpen, onNew }: P) {
  const list = d.people.map(p => ({ ...p, b: balance(d.tx, p.id) }))
    .sort((a, b) => b.b.net - a.b.net || a.name.localeCompare(b.name, 'th'))
  const total = (k: 'adv' | 'due' | 'net') => list.reduce((a, p) => a + Math.max(0, p.b[k]), 0)
  return (
    <>
      <Head title="คนงาน" add="เพิ่มคน" onAdd={() => onNew('people')} />
      {list.length > 0 && <div className="bank">
        <span className="bank-mid"><small>คงเหลือต้องจ่ายรวม</small>฿ {money(total('net'), 0)}</span>
        <span className="bank-end"><span>ค่าแรงค้าง {money(total('due'), 0)}</span><span>เงินเบิกค้าง {money(total('adv'), 0)}</span></span>
      </div>}
      {list.length > 0 && <div className="panel list">{list.map(p => (
        <button className="row" key={p.id} onClick={() => onOpen('people', p.id)}>
          <span className="face">{[...p.name].find(c => /[ก-ฮA-Za-z]/.test(c)) ?? '?'}</span>
          <span className="row-main"><b>{p.name}</b><small>{payText(p)}</small></span>
          {p.b.net !== 0
            ? <span className={`row-num ${p.b.net < 0 ? 'bad' : ''}`}>{money(Math.abs(p.b.net))}<small>{p.b.net < 0 ? 'ติดเงินอยู่' : 'คงเหลือต้องจ่าย'}</small></span>
            : <span className="soft">ไม่ค้าง</span>}
        </button>
      ))}</div>}
      <p className="empty">{list.length ? 'คงเหลือ = ค่าแรงจากวันทำงานหรือตันที่ทำ − ที่จ่ายแล้ว − เงินเบิกค้าง ตัวเลขสีแดงคือพนักงานเบิกเกินค่าแรง' : 'ยังไม่มีพนักงาน เพิ่มชื่อคนขับหรือคนตัดก่อน แล้วจดยอดเบิกได้เลย'}</p>
    </>
  )
}
