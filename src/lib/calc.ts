import { daysAgo, iso, r2 } from './format'
import { SEASON_START, type Data, type Tx } from './types'

export type Sum = {
  in: number; out: number; win: number; tons: number; trips: number
  fuel: number; wage: number; fix: number; etc: number; adv: number; liters: number
}
export type Period = 'week' | 'month' | 'all'
export const PARTS = [['fuel', 'น้ำมัน'], ['wage', 'ค่าแรง'], ['fix', 'ซ่อมรถ'], ['etc', 'อื่น ๆ']] as const

/** ค่าตัดและค่าคีบของเที่ยว นับเป็นค่าแรงตั้งแต่วันที่จดเที่ยว */
export const crewCost = (t: Tx, person?: string) =>
  t.type !== 'in' || !t.tons ? 0
    : (!person || t.cutter === person ? t.tons * (t.cutter ? t.cutRate ?? 0 : 0) : 0)
    + (!person || t.loader === person ? t.tons * (t.loader ? t.loadRate ?? 0 : 0) : 0)

export function summarize(list: Tx[]): Sum {
  const o: Sum = { in: 0, out: 0, win: 0, tons: 0, trips: 0, fuel: 0, wage: 0, fix: 0, etc: 0, adv: 0, liters: 0 }
  for (const t of list) {
    if (t.type === 'in') {
      o.in += t.amount
      o.tons += t.tons ?? 0
      if (t.tons) o.trips++
      const crew = crewCost(t)
      o.out += crew
      o.wage += crew
    } else if (t.type === 'work' || (t.type === 'wage' && !t.settle)) {
      o.out += t.amount
      o.wage += t.amount
    } else if (t.type === 'out') {
      o.out += t.amount
      o[t.cat === 'fuel' || t.cat === 'fix' ? t.cat : 'etc'] += t.amount
      if (t.cat === 'fuel') o.liters += t.liters ?? 0
    } else if (t.type === 'adv') o.adv += t.amount
  }
  o.out = r2(o.out)
  o.wage = r2(o.wage)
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

/** ค่าแรงของคนนี้จากวันทำงานและตันที่ตัด/คีบ: ยอดที่ได้ ที่จ่ายแล้ว และที่ยังค้างจ่าย */
export function crewPay(tx: Tx[], person: string, skip?: string) {
  let tons = 0, days = 0, earned = 0, paid = 0
  for (const t of tx) {
    if (t.id === skip) continue
    const c = crewCost(t, person)
    if (c) { earned += c; tons += t.tons ?? 0 }
    if (t.type === 'work' && t.person === person) { earned += t.amount; days += t.days ?? 0 }
    if (t.type === 'wage' && t.settle && t.person === person) paid += t.amount
  }
  return { tons: Math.round(tons * 1000) / 1000, days, earned: r2(earned), paid: r2(paid), due: r2(earned - paid) }
}

/** คงเหลือสุทธิ = ค่าแรงค้างจ่าย − เงินเบิกค้าง (ติดลบ = พนักงานติดเงินอยู่) */
export function balance(tx: Tx[], person: string) {
  const p = crewPay(tx, person)
  const adv = owed(tx, person)
  return { ...p, adv, net: r2(p.due - adv) }
}

export type Group = 'job' | 'month' | 'season'
const day = (s: string) => { const [y, m] = s.split('-').map(Number); return { y, m } }
export const seasonKey = (date: string) => { const { y, m } = day(date); return String(m >= SEASON_START ? y : y - 1) }
export const seasonText = (key: string) => `ฤดู ${+key + 543}/${String((+key + 544) % 100).padStart(2, '0')}`
export const monthText = (key: string) => new Date(+key.slice(0, 4), +key.slice(5, 7) - 1, 1).toLocaleDateString('th-TH', { month: 'long', year: 'numeric' })

/** กำไรขาดทุนแยกตามงาน เดือน หรือฤดู เรียงล่าสุดก่อน งานที่ไม่ผูกอยู่แถว “ส่วนกลาง” */
export function profitBy(d: Data, g: Group) {
  const keyOf = (t: Tx) => (g === 'job' ? t.job ?? '' : g === 'month' ? t.date.slice(0, 7) : seasonKey(t.date))
  const groups = new Map<string, Tx[]>()
  for (const t of d.tx) groups.set(keyOf(t), [...(groups.get(keyOf(t)) ?? []), t])
  const label = (k: string) => (g === 'job' ? d.jobs.find(j => j.id === k)?.name ?? 'ส่วนกลาง (ไม่ผูกงาน)' : g === 'month' ? monthText(k) : seasonText(k))
  const last = (l: Tx[]) => l.reduce((m, t) => (t.date > m ? t.date : m), '')
  return [...groups].map(([k, l]) => ({ key: k, label: label(k), sum: summarize(l), last: last(l), done: d.jobs.find(j => j.id === k)?.done }))
    .filter(r => r.sum.in || r.sum.out)
    .sort((a, b) => g === 'job' ? Number(!a.key) - Number(!b.key) || Number(a.done ?? 0) - Number(b.done ?? 0) || b.last.localeCompare(a.last) : b.key.localeCompare(a.key))
}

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
export function recentFirst<T extends { id: string }>(items: T[], tx: Data['tx'], key: 'job' | 'truck' | 'person' | 'cutter' | 'loader') {
  const last = new Map<string, number>()
  for (const t of tx) if (t[key]) last.set(t[key]!, Math.max(last.get(t[key]!) ?? 0, t.at))
  return [...items].sort((a, b) => (last.get(b.id) ?? 0) - (last.get(a.id) ?? 0))
}
