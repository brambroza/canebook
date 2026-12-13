import { crewPay, newest, owed } from './calc'
import { daysAgo, money, num, r2 } from './format'
import type { Data, Tx, TxType } from './types'
import { IN_CATS, payOf, TRUCK_KINDS } from './types'

export type Kind = 'in' | 'fuel' | 'fix' | 'adv' | 'wage' | 'other' | 'ret' | 'work'
export const KIND_LABEL: Record<Kind, string> = {
  in: 'เที่ยว', fuel: 'ค่าน้ำมัน', fix: 'ค่าซ่อมรถ', adv: 'เบิกล่วงหน้า', wage: 'ค่าแรง', other: 'รายจ่ายอื่น', ret: 'รับคืนเงินเบิก', work: 'วันทำงาน',
}
const TYPE: Record<Kind, TxType> = { in: 'in', fuel: 'out', fix: 'out', other: 'out', adv: 'adv', wage: 'wage', ret: 'ret', work: 'work' }
export const kindOf = (t: Tx): Kind =>
  t.type !== 'out' ? t.type : t.cat === 'fuel' || t.cat === 'fix' ? t.cat : 'other'

/** ค่าในฟอร์มเป็น string ทั้งหมด ค่า '+' ใน job/truck/person/cutter/loader คือกำลังเพิ่มใหม่
 *  fuelL/fuelB/fuelRate = น้ำมันที่จดพร้อมเที่ยว, pay = 'due' เมื่อจ่ายเคลียร์ค่าตัด/คีบค้าง */
const FIELDS = ['date', 'amount', 'note', 'job', 'truck', 'person', 'cat', 'tons', 'rate', 'liters', 'odo', 'part', 'parts', 'labor', 'shop', 'deduct',
  'cutter', 'loader', 'cutRate', 'loadRate', 'fuelL', 'fuelB', 'fuelRate', 'pay', 'days', 'crew',
  'jobNew', 'truckNew', 'personNew', 'cutterNew', 'loaderNew', 'truckKind'] as const
export type Field = (typeof FIELDS)[number]
export const NEW_FIELDS = ['job', 'truck', 'person', 'cutter', 'loader'] as const
export type Draft = Record<Field, string> & { kind: Kind; id?: string; at?: number; touched?: boolean; fuelId?: string }

const lastFuelRate = (d: Data) => String(d.tx.filter(t => t.cat === 'fuel' && t.rate).sort(newest)[0]?.rate ?? '')
const personRate = (d: Data, id: string) => String(d.people.find(p => p.id === id)?.rate || '')
const str = (n: number) => (n > 0 ? String(r2(n)) : '')
const blank = () => Object.fromEntries(FIELDS.map(f => [f, ''])) as Record<Field, string>

export function newDraft(kind: Kind, d: Data, preset: Partial<Draft> = {}): Draft {
  const open = d.jobs.filter(j => !j.done)
  const draft: Draft = { ...blank(), kind, date: daysAgo(0), truckKind: TRUCK_KINDS[0], ...preset }
  if (kind === 'in') {
    draft.cat ||= IN_CATS[0]
    if (!draft.job && open.length === 1) draft.job = open[0].id
    draft.rate = String(d.jobs.find(j => j.id === draft.job)?.rate || '')
    draft.fuelRate = lastFuelRate(d)
    // เที่ยวส่วนใหญ่ใช้ทีมตัดและคนคีบชุดเดิม
    const last = d.tx.filter(t => t.type === 'in' && t.tons).sort(newest)[0]
    if (last) {
      draft.cutter = last.cutter ?? ''; draft.cutRate = personRate(d, draft.cutter)
      draft.loader = last.loader ?? ''; draft.loadRate = personRate(d, draft.loader)
    }
  }
  if (kind === 'fuel') draft.rate = lastFuelRate(d)
  if (kind === 'work') {
    // ทีมรายวันมักเป็นชุดเดิม ดึงคนจากวันทำงานล่าสุด
    const work = d.tx.filter(t => t.type === 'work').sort(newest)
    const lastDay = work[0]?.date
    draft.days ||= '1'
    if (!draft.crew) draft.crew = draft.person || [...new Set(work.filter(t => t.date === lastDay).map(t => t.person!))].join(',')
    if (!draft.job) draft.job = work[0]?.job ?? (open.length === 1 ? open[0].id : '')
  }
  if (kind === 'other') draft.cat ||= 'food'
  if (kind === 'wage' && draft.person) return change(draft, 'person', draft.person, d)
  if ((kind === 'fuel' || kind === 'fix' || kind === 'in') && !draft.truck && d.trucks.length === 1) draft.truck = d.trucks[0].id
  return draft
}

export function toDraft(t: Tx, d: Data): Draft {
  const s = Object.fromEntries(FIELDS.map(f => {
    const v = (t as Record<string, unknown>)[f]
    return [f, v === 0 || v == null ? '' : String(v)]
  })) as Record<Field, string>
  const x: Draft = { ...blank(), ...s, truckKind: TRUCK_KINDS[0], kind: kindOf(t), id: t.id, at: t.at, touched: true, pay: t.settle ? 'due' : '', crew: t.type === 'work' ? t.person ?? '' : '' }
  const fuel = d.tx.find(f => f.trip === t.id)
  if (fuel) Object.assign(x, { fuelId: fuel.id, fuelL: fuel.liters ? String(fuel.liters) : '', fuelB: String(fuel.amount), fuelRate: fuel.rate ? String(fuel.rate) : '' })
  else if (t.type === 'in') x.fuelRate = lastFuelRate(d)
  return x
}

/** แก้ 1 ช่อง แล้วคำนวณช่องที่เกี่ยวข้องให้ */
export function change(prev: Draft, f: Field, v: string, d: Data): Draft {
  const x: Draft = { ...prev, [f]: v }
  if (x.kind === 'in') {
    if (f === 'job') x.rate = String(d.jobs.find(j => j.id === v)?.rate || x.rate)
    if ((f === 'tons' || f === 'rate' || f === 'job') && num(x.tons) && num(x.rate)) x.amount = str(num(x.tons) * num(x.rate))
    if (f === 'cutter') x.cutRate = personRate(d, v)
    if (f === 'loader') x.loadRate = personRate(d, v)
    if (f === 'fuelL' && num(x.fuelRate)) x.fuelB = str(num(x.fuelL) * num(x.fuelRate))
  }
  if (x.kind === 'fuel') {
    if ((f === 'liters' || f === 'rate') && num(x.liters) && num(x.rate)) x.amount = str(num(x.liters) * num(x.rate))
    else if ((f === 'amount' || f === 'rate') && num(x.amount) && num(x.rate)) x.liters = str(num(x.amount) / num(x.rate))
  }
  if (x.kind === 'fix') {
    if (f === 'parts' || f === 'labor') x.amount = str(num(x.parts) + num(x.labor))
    if (f === 'amount') x.parts = x.labor = ''
  }
  if (x.kind === 'wage') {
    const ok = x.person && x.person !== '+'
    if (f === 'person') { x.touched = false; x.pay = ok && crewPay(d.tx, v, x.id).due > 0 ? 'due' : '' }
    if ((f === 'person' || f === 'pay') && x.pay === 'due') x.amount = str(crewPay(d.tx, x.person, x.id).due)
    if (f === 'deduct') x.touched = true
    if (!x.touched && (f === 'person' || f === 'amount' || f === 'pay'))
      x.deduct = ok ? str(Math.min(owed(d.tx, x.person, x.id), num(x.amount))) : ''
  }
  return x
}

export function validate(x: Draft, d: Data): { field: Field; msg: string } | null {
  const bad = (field: Field, msg: string) => ({ field, msg })
  for (const k of NEW_FIELDS)
    if (x[k] === '+' && !x[`${k}New`].trim()) return bad(`${k}New`, 'พิมพ์ชื่อที่จะเพิ่มใหม่')
  if (x.kind === 'in' && !x.job) return bad('job', 'เลือกงานที่ได้รายรับนี้')
  if ((x.kind === 'fuel' || x.kind === 'fix') && !x.truck) return bad('truck', 'เลือกรถก่อน')
  if ((x.kind === 'adv' || x.kind === 'wage' || x.kind === 'ret') && !x.person) return bad('person', 'เลือกพนักงานก่อน')
  if (x.kind === 'fix' && !x.part) return bad('part', 'เลือกว่าซ่อมอะไร')
  if (x.kind === 'work') {
    const ids = x.crew.split(',').filter(Boolean)
    if (!ids.length) return bad('crew', 'เลือกคนที่มาทำงาน')
    const noRate = ids.map(i => d.people.find(p => p.id === i)).find(p => !p?.rate)
    if (noRate) return bad('crew', `ยังไม่ได้ตั้งค่าแรงของ ${noRate.name} ตั้งได้ที่เมนูคนงาน`)
    if (!(num(x.days) > 0)) return bad('days', 'ใส่จำนวนวัน')
    if (!x.date) return bad('date', 'เลือกวันที่')
    return null
  }
  const trip = x.kind === 'in' && x.cat !== 'อื่น ๆ'
  if (trip && !(num(x.tons) > 0)) return bad('tons', 'ใส่น้ำหนักอ้อยของเที่ยวนี้')
  if (trip && x.cutter && !(num(x.cutRate) > 0)) return bad('cutRate', 'ใส่ค่าตัดต่อตัน')
  if (trip && x.loader && !(num(x.loadRate) > 0)) return bad('loadRate', 'ใส่ค่าคีบต่อตัน')
  if (trip && x.cutter && x.cutter !== '+' && x.cutter === x.loader) return bad('loader', 'คนคีบต้องไม่ใช่ทีมตัดเดียวกัน')
  if (trip && (num(x.fuelL) > 0) !== (num(x.fuelB) > 0)) return bad(num(x.fuelL) > 0 ? 'fuelB' : 'fuelL', 'ใส่น้ำมันให้ครบทั้งลิตรและบาท')
  const a = num(x.amount)
  if (!(r2(a) > 0)) return bad(trip ? 'rate' : 'amount', trip ? 'ใส่ราคาต่อตัน' : 'ใส่จำนวนเงินมากกว่า 0')
  if (!x.date) return bad('date', 'เลือกวันที่')
  const o = x.person && x.person !== '+' ? Math.max(0, owed(d.tx, x.person, x.id)) : 0
  if (x.kind === 'wage' && num(x.deduct) > a) return bad('deduct', 'ยอดหักต้องไม่เกินค่าแรง')
  if (x.kind === 'wage' && num(x.deduct) > o) return bad('deduct', `หักได้ไม่เกินยอดค้าง ${money(o)} บาท`)
  if (x.kind === 'wage' && x.pay === 'due') {
    const due = crewPay(d.tx, x.person, x.id).due
    if (a > due) return bad('amount', `ค่าแรงค้างจ่ายเหลือ ${money(due)} บาท`)
  }
  if (x.kind === 'ret' && a > o) return bad('amount', `คืนได้ไม่เกินยอดค้าง ${money(o)} บาท`)
  return null
}

/** เก็บเฉพาะช่องที่ใช้กับรายการประเภทนั้น */
export function toTx(x: Draft, id: string): Tx {
  const t: Tx = { id, type: TYPE[x.kind], date: x.date, amount: r2(num(x.amount)), at: x.at ?? Date.now(), note: x.note.trim() }
  const n = (v: string) => (num(v) > 0 ? num(v) : undefined)
  const s = (v: string) => v.trim() || undefined
  if (x.kind !== 'ret') t.job = s(x.job)
  if (x.kind !== 'adv' && x.kind !== 'ret') t.truck = s(x.truck)
  if (x.kind === 'adv' || x.kind === 'wage' || x.kind === 'ret') t.person = x.person
  if (x.kind === 'wage') { t.deduct = r2(num(x.deduct)); if (x.pay === 'due') t.settle = true }
  if (x.kind === 'in') {
    t.cat = x.cat
    if (x.cat !== 'อื่น ๆ') Object.assign(t, {
      tons: n(x.tons), rate: n(x.rate),
      cutter: s(x.cutter), cutRate: x.cutter ? n(x.cutRate) : undefined,
      loader: s(x.loader), loadRate: x.loader ? n(x.loadRate) : undefined,
    })
  }
  if (x.kind === 'other') t.cat = x.cat
  if (x.kind === 'fuel') Object.assign(t, { cat: 'fuel', liters: n(x.liters), rate: n(x.rate), odo: n(x.odo), shop: s(x.shop) })
  if (x.kind === 'fix') Object.assign(t, { cat: 'fix', part: x.part, parts: n(x.parts), labor: n(x.labor), odo: n(x.odo), shop: s(x.shop) })
  return t
}

/** น้ำมันที่จดพร้อมเที่ยว null = ไม่ได้ใส่น้ำมัน */
export function tripFuel(x: Draft, trip: Tx, id: string): Tx | null {
  const b = r2(num(x.fuelB)), l = num(x.fuelL)
  if (x.kind !== 'in' || x.cat === 'อื่น ๆ' || !(b > 0)) return null
  return { id, type: 'out', cat: 'fuel', date: trip.date, amount: b, liters: l > 0 ? l : undefined, rate: l > 0 ? r2(b / l) : undefined,
    truck: trip.truck, job: trip.job, trip: trip.id, note: '', at: trip.at + 1 }
}

/** วันทำงาน 1 รายการต่อ 1 คน ค่าแรง = วัน × ค่าแรงต่อวันของคนนั้น ณ วันที่จด */
export function workTxs(x: Draft, d: Data, newId: () => string): Tx[] {
  const days = num(x.days)
  return x.crew.split(',').filter(Boolean).map((p, i) => {
    const rate = d.people.find(q => q.id === p)?.rate ?? 0
    return { id: x.id && i === 0 ? x.id : newId(), type: 'work', person: p, days, rate, amount: r2(days * rate), date: x.date,
      job: x.job || undefined, note: x.note.trim(), at: x.at ?? Date.now() + i }
  })
}

/** คนที่ลงวันทำงานได้: จ้างรายวันหรือเหมาต่อวันก่อน แล้วตามด้วยคนอื่น */
export const workPeople = (d: Data) => [...d.people].sort((a, b) => Number(payOf(a) === 'ton') - Number(payOf(b) === 'ton'))
