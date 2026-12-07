export const num = (v: unknown) => {
  const n = Number(String(v ?? '').replace(/,/g, ''))
  return Number.isFinite(n) ? n : 0
}
export const r2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100
export const money = (n: number, digits = 2) =>
  n.toLocaleString('en-US', { maximumFractionDigits: digits }).replace('-', '−')

export const iso = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
export const daysAgo = (n: number) => {
  const d = new Date()
  d.setDate(d.getDate() - n)
  return iso(d)
}
export const thaiDay = (s: string, opt: Intl.DateTimeFormatOptions = { weekday: 'long', day: 'numeric', month: 'long' }) => {
  if (s === daysAgo(0)) return 'วันนี้'
  if (s === daysAgo(1)) return 'เมื่อวาน'
  const [y, m, d] = s.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString('th-TH', opt)
}
