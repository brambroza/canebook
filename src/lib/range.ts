import { iso, num } from './format'
import type { Tx } from './types'

export type Mode = 'week' | 'month' | 'all'
export type Range = { from: string; to: string }
export type Bucket = { key: string; in: number; out: number }

const day = (s: string) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d) }
const shift = (s: string, n: number) => { const d = day(s); d.setDate(d.getDate() + n); return iso(d) }

/** สัปดาห์เริ่มวันอาทิตย์ back = ย้อนกี่ช่วง */
export function rangeOf(mode: Mode, back: number, tx: Tx[], today: string): Range {
  if (mode === 'week') {
    const from = shift(today, -day(today).getDay() - back * 7)
    return { from, to: shift(from, 6) }
  }
  if (mode === 'month') {
    const t = day(today)
    return { from: iso(new Date(t.getFullYear(), t.getMonth() - back, 1)), to: iso(new Date(t.getFullYear(), t.getMonth() - back + 1, 0)) }
  }
  const dates = tx.map(t => t.date).sort()
  return { from: dates[0] ?? today, to: dates.at(-1) ?? today }
}

/** ช่วงก่อนหน้าสำหรับเทียบ ถ้าช่วงนี้ยังไม่จบ ตัดให้เหลือจำนวนวันเท่ากัน */
export function prevRange(mode: Mode, back: number, today: string): Range {
  const now = rangeOf(mode, back, [], today)
  const p = rangeOf(mode, back + 1, [], today)
  if (today >= now.to) return p
  const cut = shift(p.from, Math.round((day(today).getTime() - day(now.from).getTime()) / 864e5))
  return { from: p.from, to: cut < p.to ? cut : p.to }
}

export const within = (tx: Tx[], r: Range) => tx.filter(t => t.date >= r.from && t.date <= r.to)

/** รับ-จ่ายรายวัน ช่วงยาวเกิน 2 เดือนรวมเป็นรายเดือน */
export function buckets(tx: Tx[], r: Range): Bucket[] {
  const monthly = (day(r.to).getTime() - day(r.from).getTime()) / 864e5 > 62
  const map = new Map<string, Bucket>()
  for (let d = r.from; d <= r.to; d = shift(d, 1)) {
    const key = monthly ? d.slice(0, 7) : d
    if (!map.has(key)) map.set(key, { key, in: 0, out: 0 })
  }
  for (const t of within(tx, r)) {
    const b = map.get(monthly ? t.date.slice(0, 7) : t.date)!
    if (t.type === 'in') b.in += num(t.amount)
    else if (t.type === 'out' || t.type === 'wage') b.out += num(t.amount)
  }
  return [...map.values()]
}

const fmt = (s: string, o: Intl.DateTimeFormatOptions) => day(s).toLocaleDateString('th-TH', o)
export const rangeText = (mode: Mode, r: Range) =>
  mode === 'month' ? fmt(r.from, { month: 'long', year: 'numeric' })
    : `${fmt(r.from, { day: 'numeric', month: 'short' })} – ${fmt(r.to, { day: 'numeric', month: 'short', year: 'numeric' })}`
export const bucketText = (key: string) =>
  key.length === 7 ? fmt(`${key}-01`, { month: 'short', year: '2-digit' }) : fmt(key, { day: 'numeric', month: 'short' })
export const axisText = (key: string, mode: Mode) =>
  key.length === 7 ? fmt(`${key}-01`, { month: 'short' }) : mode === 'week' ? ['อา', 'จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส'][day(key).getDay()] : mode === 'month' ? String(day(key).getDate()) : fmt(key, { day: 'numeric', month: 'short' })
