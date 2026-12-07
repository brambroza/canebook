import { daysAgo, iso, r2 } from './format'
import type { Data, Tx } from './types'

export type Sum = {
  in: number; out: number; win: number; tons: number; trips: number
  fuel: number; wage: number; fix: number; etc: number; adv: number; liters: number
}
export type Period = 'week' | 'month' | 'all'
export const PARTS = [['fuel', 'น้ำมัน'], ['wage', 'ค่าแรง'], ['fix', 'ซ่อมรถ'], ['etc', 'อื่น ๆ']] as const

export function summarize(list: Tx[]): Sum {
  const o: Sum = { in: 0, out: 0, win: 0, tons: 0, trips: 0, fuel: 0, wage: 0, fix: 0, etc: 0, adv: 0, liters: 0 }
  for (const t of list) {
    if (t.type === 'in') {
      o.in += t.amount
      o.tons += t.tons ?? 0
      if (t.tons) o.trips++
    } else if (t.type === 'wage') {
      o.out += t.amount
      o.wage += t.amount
    } else if (t.type === 'out') {
      o.out += t.amount
      o[t.cat === 'fuel' || t.cat === 'fix' ? t.cat : 'etc'] += t.amount
      if (t.cat === 'fuel') o.liters += t.liters ?? 0
    } else if (t.type === 'adv') o.adv += t.amount
  }
  o.win = r2(o.in - o.out)
  return o
}

/** เงินเบิกค้างหักของพนักงาน ไม่นับรายการ skip (ใช้ตอนแก้ไขรายการเดิม) */
export const owed = (tx: Tx[], person: string, skip?: string) =>
  r2(tx.reduce((s, t) => {
    if (t.person !== person || t.id === skip) return s
    if (t.type === 'adv') return s + t.amount
    if (t.type === 'wage') return s - (t.deduct ?? 0)
    if (t.type === 'ret') return s - t.amount
    return s
  }, 0))

export const newest = (a: Tx, b: Tx) => b.date.localeCompare(a.date) || b.at - a.at

export function inPeriod(t: Tx, p: Period) {
  if (p === 'all') return true
  if (p === 'month') return t.date.startsWith(iso(new Date()).slice(0, 7))
  return t.date >= daysAgo(6) && t.date <= daysAgo(0)
}

/** กม./ลิตร จากเลขไมล์ครั้งแรกถึงครั้งล่าสุด น้ำมันครั้งแรกไม่นับเพราะเป็นของระยะก่อนหน้า */
export function kmPerLiter(tx: Tx[], truck: string): number | null {
  const f = tx.filter(t => t.truck === truck && t.cat === 'fuel').sort((a, b) => newest(b, a))
  const a = f.findIndex(t => t.odo)
  const b = f.findLastIndex(t => t.odo)
  if (a < 0 || a === b) return null
  const leg = f.slice(a + 1, b + 1)
  if (leg.some(t => !t.liters)) return null
  const km = f[b].odo! - f[a].odo!
  const liters = leg.reduce((s, t) => s + t.liters!, 0)
  return km > 0 ? km / liters : null
}

/** เรียงตามที่ใช้ล่าสุด ให้ตัวเลือกที่ใช้บ่อยอยู่ใกล้นิ้ว */
export function recentFirst<T extends { id: string }>(items: T[], tx: Data['tx'], key: 'job' | 'truck' | 'person') {
  const last = new Map<string, number>()
  for (const t of tx) if (t[key]) last.set(t[key]!, Math.max(last.get(t[key]!) ?? 0, t.at))
  return [...items].sort((a, b) => (last.get(b.id) ?? 0) - (last.get(a.id) ?? 0))
}
