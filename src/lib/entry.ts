import { newest, owed } from './calc'
import { daysAgo, money, num, r2 } from './format'
import type { Data, Tx, TxType } from './types'
import { IN_CATS, TRUCK_KINDS } from './types'

export type Kind = 'in' | 'fuel' | 'fix' | 'adv' | 'wage' | 'other' | 'ret'
export const KIND_LABEL: Record<Kind, string> = {
  in: 'รายรับ', fuel: 'ค่าน้ำมัน', fix: 'ค่าซ่อมรถ', adv: 'เบิกล่วงหน้า', wage: 'ค่าแรง', other: 'รายจ่ายอื่น', ret: 'รับคืนเงินเบิก',
}
const TYPE: Record<Kind, TxType> = { in: 'in', fuel: 'out', fix: 'out', other: 'out', adv: 'adv', wage: 'wage', ret: 'ret' }
export const kindOf = (t: Tx): Kind =>
  t.type !== 'out' ? t.type : t.cat === 'fuel' || t.cat === 'fix' ? t.cat : 'other'

/** ค่าในฟอร์มเป็น string ทั้งหมด ค่า '+' ใน job/truck/person คือกำลังเพิ่มใหม่ */
const FIELDS = ['date', 'amount', 'note', 'job', 'truck', 'person', 'cat', 'tons', 'rate', 'liters', 'odo', 'part', 'parts', 'labor', 'shop', 'deduct', 'jobNew', 'truckNew', 'personNew', 'truckKind'] as const
export type Field = (typeof FIELDS)[number]
export type Draft = Record<Field, string> & { kind: Kind; id?: string; at?: number; touched?: boolean }

export function newDraft(kind: Kind, d: Data, preset: Partial<Draft> = {}): Draft {
  const blank = Object.fromEntries(FIELDS.map(f => [f, ''])) as Record<Field, string>
  const open = d.jobs.filter(j => !j.done)
  const draft: Draft = { ...blank, kind, date: daysAgo(0), truckKind: TRUCK_KINDS[0], ...preset }
  if (kind === 'in') {
    draft.cat ||= IN_CATS[0]
    if (!draft.job && open.length === 1) draft.job = open[0].id
    draft.rate = String(d.jobs.find(j => j.id === draft.job)?.rate || '')
  }
  if (kind === 'fuel') draft.rate = String(d.tx.filter(t => t.cat === 'fuel' && t.rate).sort(newest)[0]?.rate ?? '')
  if (kind === 'other') draft.cat ||= 'food'
  if ((kind === 'fuel' || kind === 'fix') && !draft.truck && d.trucks.length === 1) draft.truck = d.trucks[0].id
  return draft
}

export function toDraft(t: Tx): Draft {
  const s = Object.fromEntries(FIELDS.map(f => {
    const v = (t as Record<string, unknown>)[f]
    return [f, v === 0 || v == null ? '' : String(v)]
  })) as Record<Field, string>
  return { ...s, truckKind: TRUCK_KINDS[0], kind: kindOf(t), id: t.id, at: t.at, touched: true }
}

const str = (n: number) => (n > 0 ? String(r2(n)) : '')

/** แก้ 1 ช่อง แล้วคำนวณช่องที่เกี่ยวข้องให้ */
export function change(prev: Draft, f: Field, v: string, d: Data): Draft {
  const x: Draft = { ...prev, [f]: v }
  if (x.kind === 'in') {
    if (f === 'job') x.rate = String(d.jobs.find(j => j.id === v)?.rate || x.rate)
    if ((f === 'tons' || f === 'rate' || f === 'job') && num(x.tons) && num(x.rate)) x.amount = str(num(x.tons) * num(x.rate))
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
    if (f === 'deduct') x.touched = true
    if (f === 'person') x.touched = false
    if (!x.touched && (f === 'person' || f === 'amount'))
      x.deduct = x.person && x.person !== '+' ? str(Math.min(owed(d.tx, x.person, x.id), num(x.amount))) : ''
  }
  return x
}

export function validate(x: Draft, d: Data): { field: Field; msg: string } | null {
  const bad = (field: Field, msg: string) => ({ field, msg })
  for (const k of ['job', 'truck', 'person'] as const)
    if (x[k] === '+' && !x[`${k}New`].trim()) return bad(`${k}New`, 'พิมพ์ชื่อที่จะเพิ่มใหม่')
  if (x.kind === 'in' && !x.job) return bad('job', 'เลือกงานที่ได้รายรับนี้')
  if ((x.kind === 'fuel' || x.kind === 'fix') && !x.truck) return bad('truck', 'เลือกรถก่อน')
  if ((x.kind === 'adv' || x.kind === 'wage' || x.kind === 'ret') && !x.person) return bad('person', 'เลือกพนักงานก่อน')
  if (x.kind === 'fix' && !x.part) return bad('part', 'เลือกว่าซ่อมอะไร')
  const a = num(x.amount)
  if (!(r2(a) > 0)) return bad('amount', 'ใส่จำนวนเงินมากกว่า 0')
  if (!x.date) return bad('date', 'เลือกวันที่')
  const o = x.person && x.person !== '+' ? Math.max(0, owed(d.tx, x.person, x.id)) : 0
  if (x.kind === 'wage' && num(x.deduct) > a) return bad('deduct', 'ยอดหักต้องไม่เกินค่าแรง')
  if (x.kind === 'wage' && num(x.deduct) > o) return bad('deduct', `หักได้ไม่เกินยอดค้าง ${money(o)} บาท`)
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
  if (x.kind === 'wage') t.deduct = r2(num(x.deduct))
  if (x.kind === 'in') {
    t.cat = x.cat
    if (x.cat !== 'อื่น ๆ') Object.assign(t, { tons: n(x.tons), rate: n(x.rate) })
  }
  if (x.kind === 'other') t.cat = x.cat
  if (x.kind === 'fuel') Object.assign(t, { cat: 'fuel', liters: n(x.liters), rate: n(x.rate), odo: n(x.odo), shop: s(x.shop) })
  if (x.kind === 'fix') Object.assign(t, { cat: 'fix', part: x.part, parts: n(x.parts), labor: n(x.labor), odo: n(x.odo), shop: s(x.shop) })
  return t
}
