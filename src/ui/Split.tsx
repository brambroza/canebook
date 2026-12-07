import { PARTS, type Sum } from '../lib/calc'
import { money } from '../lib/format'

/** แถบเดียวแสดงว่ารายรับหมดไปกับอะไร ส่วนท้ายคือกำไร */
export function Split({ sum }: { sum: Sum }) {
  const total = Math.max(sum.in, sum.out)
  const segs = [...PARTS.map(([k]) => [k, sum[k]] as const), ['win', Math.max(0, sum.win)] as const].filter(s => s[1] > 0)
  return (
    <span className="split" role="img" aria-label={`รายรับ ${money(sum.in)} บาท รายจ่าย ${money(sum.out)} บาท`}>
      {segs.map(([k, v]) => <i key={k} style={{ flexGrow: v / total, background: `var(--c-${k})` }} />)}
    </span>
  )
}

export const Dot = ({ k }: { k: string }) => <span className="dot" style={{ background: `var(--c-${k})` }} />
