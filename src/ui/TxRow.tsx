import { Banknote, CalendarCheck, Fuel, HandCoins, ReceiptText, Truck, Undo2, Wrench } from 'lucide-react'
import { newest } from '../lib/calc'
import { kindOf, type Kind } from '../lib/entry'
import { money, thaiDay } from '../lib/format'
import { OTHER_CATS, type Data, type Tx } from '../lib/types'

export const KIND_ICON = { in: Truck, fuel: Fuel, fix: Wrench, adv: HandCoins, wage: Banknote, other: ReceiptText, ret: Undo2, work: CalendarCheck } satisfies Record<Kind, unknown>

const name = (list: { id: string; name: string }[], id?: string) => list.find(x => x.id === id)?.name ?? ''

export function txTitle(t: Tx, d: Data) {
  const who = name(d.people, t.person)
  switch (kindOf(t)) {
    case 'in': return t.tons ? 'เที่ยว' : t.cat ?? 'รายรับ'
    case 'fuel': return 'น้ำมัน'
    case 'fix': return t.part && t.part !== 'อื่น ๆ' ? `ซ่อม ${t.part}` : 'ซ่อมรถ'
    case 'other': return OTHER_CATS.find(c => c[0] === t.cat)?.[1] ?? 'รายจ่าย'
    case 'adv': return `${who} เบิก`
    case 'wage': return t.settle ? `${who} รับค่าแรง` : `${who} ค่าแรง`
    case 'work': return `${who} ทำงาน${t.days === 0.5 ? 'ครึ่งวัน' : ` ${money(t.days ?? 0, 1)} วัน`}`
    case 'ret': return `${who} คืนเงินเบิก`
  }
}

export const txText = (t: Tx, d: Data) =>
  [txTitle(t, d), name(d.jobs, t.job), name(d.trucks, t.truck), name(d.people, t.cutter), name(d.people, t.loader), t.shop, t.note, t.amount].join(' ').toLowerCase()

type RowProps = { d: Data; onOpen: (t: Tx) => void; flat?: boolean; hide?: boolean }

function extra(t: Tx) {
  if (t.type === 'in' && t.tons) return `${money(t.tons, 3)} ตัน`
  if (t.cat === 'fuel' && t.liters) return `${money(t.liters)} ลิตร`
  if (t.type === 'wage' && t.deduct) return `หักเบิก ${money(t.deduct)}`
  return ''
}

function TxRow({ t, d, onOpen, flat, hide }: RowProps & { t: Tx }) {
  const kind = kindOf(t)
  const Icon = KIND_ICON[kind]
  const plus = t.type === 'in' || t.type === 'ret'
  const cutter = name(d.people, t.cutter)
  const sub = [name(d.trucks, t.truck), cutter && `ตัด ${cutter}`, name(d.jobs, t.job), t.shop, t.note].filter(Boolean).join(', ')
  return (
    <button className="row" onClick={() => onOpen(t)}>
      <span className={`ico k-${kind}`}><Icon size={20} /></span>
      <span className="row-main"><b>{txTitle(t, d)}</b><small>{flat && `${thaiDay(t.date, { day: 'numeric', month: 'short' })}, `}{sub || 'ส่วนกลาง'}</small></span>
      <span className="row-num">{plus ? '+' : '−'}{hide ? '•••' : money(t.amount)}<small>{!hide && extra(t)}</small></span>
    </button>
  )
}

export function Ledger({ list, ...p }: RowProps & { list: Tx[] }) {
  if (p.flat) return list.map(t => <TxRow key={t.id} t={t} {...p} />)
  const days = new Map<string, Tx[]>()
  for (const t of [...list].sort(newest)) days.set(t.date, [...(days.get(t.date) ?? []), t])
  return [...days].map(([day, rows]) => (
    <section key={day}>
      <h3 className="day">{thaiDay(day)}</h3>
      <div className="panel list">{rows.map(t => <TxRow key={t.id} t={t} {...p} />)}</div>
    </section>
  ))
}
