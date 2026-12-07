import { Plus } from 'lucide-react'
import { useState, type InputHTMLAttributes, type ReactNode } from 'react'

type InputProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'onChange'> & {
  label: string; unit?: string; value: string; onChange: (v: string) => void; wide?: boolean
}

export function Text({ label, unit, value, onChange, wide, ...rest }: InputProps) {
  return (
    <label className={`field ${wide ? 'wide' : ''}`}>
      <span>{label}</span>
      <span className="box">
        <input {...rest} value={value} onChange={e => onChange(e.target.value)} />
        {unit && <em>{unit}</em>}
      </span>
    </label>
  )
}

const digits = (v: string) => {
  const [a, ...b] = v.replace(/[^\d.]/g, '').split('.')
  return b.length ? `${a}.${b.join('')}` : a
}
const commas = (v: string) => {
  const [a, b] = v.split('.')
  return a.replace(/\B(?=(\d{3})+$)/g, ',') + (b === undefined ? '' : `.${b}`)
}

export const Num = (p: InputProps) =>
  <Text {...p} inputMode="decimal" autoComplete="off" value={commas(p.value)} onChange={v => p.onChange(digits(v))} />

/** ช่องเงินหลักของฟอร์ม ตัวใหญ่ อ่านกลางแดดได้ */
export function Amount({ label, value, onChange, id }: { label: string; value: string; onChange: (v: string) => void; id: string }) {
  return (
    <label className="amount">
      <span>{label}</span>
      <span className="amount-box">
        <input id={id} inputMode="decimal" autoComplete="off" placeholder="0" value={commas(value)} onChange={e => onChange(digits(e.target.value))} />
        <em>บาท</em>
      </span>
    </label>
  )
}

export function Chips({ label, id, value, options, onChange }: {
  label: string; id: string; value: string; options: [string, ReactNode][]; onChange: (v: string) => void
}) {
  return (
    <div className="group" role="group" aria-label={label}>
      <span className="label">{label}</span>
      <div className="chips">
        {options.map(([v, text], i) => (
          <button type="button" key={v} id={i ? undefined : id} aria-pressed={v === value} onClick={() => onChange(v)}>{text}</button>
        ))}
      </div>
    </div>
  )
}

type Item = { id: string; name: string; sub?: string }

/** เลือกงาน/รถ/คน ด้วยการแตะครั้งเดียว เพิ่มชื่อใหม่ได้โดยไม่ต้องออกจากฟอร์ม */
export function Pick({ label, id, value, items, none, newName, onNew, onChange, addLabel, children }: {
  label: string; id: string; value: string; items: Item[]; none?: string; newName: string; addLabel: string
  onNew: (v: string) => void; onChange: (v: string) => void; children?: ReactNode
}) {
  const LIMIT = 6
  const [all, setAll] = useState(false)
  const shown = all ? items : items.filter((x, i) => i < LIMIT || x.id === value)
  return (
    <div className="group" role="group" aria-label={label}>
      <span className="label">{label}</span>
      <div className="chips">
        {none && <button type="button" aria-pressed={!value} onClick={() => onChange('')}>{none}</button>}
        {shown.map((x, i) => (
          <button type="button" key={x.id} id={i ? undefined : id} aria-pressed={x.id === value} onClick={() => onChange(x.id)}>
            {x.name}{x.sub && <small>{x.sub}</small>}
          </button>
        ))}
        {shown.length < items.length && <button type="button" onClick={() => setAll(true)}>ดูอีก {items.length - shown.length}</button>}
        <button type="button" className="add" id={items.length ? undefined : id} aria-pressed={value === '+'} onClick={() => onChange(value === '+' ? '' : '+')}>
          <Plus size={17} />เพิ่ม
        </button>
      </div>
      {value === '+' && (
        <div className="new">
          <span className="box"><input id={`${id}New`} autoFocus aria-label={addLabel} placeholder={addLabel} value={newName} onChange={e => onNew(e.target.value)} /></span>
          {children}
        </div>
      )}
    </div>
  )
}
