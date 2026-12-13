import { ChevronLeft, CirclePlus, Eye, EyeOff, LayoutGrid, Search } from 'lucide-react'
import { useState } from 'react'
import { crewPay, newest, owed, summarize } from '../lib/calc'
import { kindOf, type Kind } from '../lib/entry'
import { money } from '../lib/format'
import type { Data, EntCol, Tx } from '../lib/types'
import { Split } from '../ui/Split'
import { KIND_ICON, Ledger, txText } from '../ui/TxRow'

export const TILES: [Kind, string][] = [['in', 'เที่ยว'], ['work', 'วันทำงาน'], ['fuel', 'น้ำมัน'], ['fix', 'ซ่อมรถ'], ['adv', 'เบิกเงิน'], ['wage', 'จ่ายค่าแรง'], ['ret', 'รับคืน'], ['other', 'อื่น ๆ']]

export const Tiles = ({ onAdd }: { onAdd: (k: Kind) => void }) => (
  <div className="tiles">
    {TILES.map(([k, t]) => {
      const Icon = KIND_ICON[k]
      return <button key={k} onClick={() => onAdd(k)}><span className={`ico k-${k}`}><Icon size={23} /></span>{t}</button>
    })}
  </div>
)

const KEY = 'cane-hide'
const remembered = () => { try { return localStorage.getItem(KEY) === '1' } catch { return false } }

export function Home({ d, onAdd, onMore, onTx, onPeople, onAll, onOpen, onNew }: {
  d: Data; onAdd: (k: Kind) => void; onMore: () => void; onTx: (t: Tx) => void; onPeople: () => void; onAll: () => void
  onOpen: (c: EntCol, id: string) => void; onNew: (c: EntCol) => void
}) {
  const [hide, setHide] = useState(remembered)
  const s = summarize(d.tx)
  const m = (n: number) => (hide ? '•••••' : money(n, 0))
  const debts = d.people.map(p => owed(d.tx, p.id)).filter(o => o > 0)
  const dues = d.people.map(p => crewPay(d.tx, p.id).due).filter(o => o > 0)
  const jobs = d.jobs.filter(j => !j.done).map(j => ({ ...j, s: summarize(d.tx.filter(t => t.job === j.id)) })).sort((a, b) => b.s.in - a.s.in)
  const recent = [...d.tx].sort(newest).slice(0, 8)
  const toggle = () => { setHide(!hide); try { localStorage.setItem(KEY, hide ? '0' : '1') } catch { /* จำไม่ได้ก็ใช้ต่อได้ */ } }
  return (
    <>
      <div className="total">
        <span>{s.win < 0 ? 'ขาดทุนรวม' : 'กำไรรวม'}</span>
        <p><strong>฿ {m(Math.abs(s.win))}</strong><button aria-label={hide ? 'แสดงตัวเลข' : 'ซ่อนตัวเลข'} aria-pressed={hide} onClick={toggle}>{hide ? <EyeOff size={22} /> : <Eye size={22} />}</button></p>
      </div>

      <h2 className="with">งาน<button aria-label="เพิ่มงาน" onClick={() => onNew('jobs')}><CirclePlus size={23} /></button></h2>
      <div className="cards">
        {jobs.map(j => (
          <button key={j.id} className="bank" onClick={() => onOpen('jobs', j.id)}>
            <span className="bank-top"><b>{j.name}</b><small>{money(j.s.tons, 1)} ตัน</small></span>
            <span className="bank-mid"><small>{j.s.win < 0 ? 'ขาดทุน' : 'กำไร'}</small>฿ {m(Math.abs(j.s.win))}</span>
            <Split sum={j.s} />
            <span className="bank-end"><span>{j.owner || 'ยังไม่ระบุเจ้าของไร่'}</span><span>{j.mill}</span></span>
          </button>
        ))}
        {!jobs.length && <button className="bank new-job" onClick={() => onNew('jobs')}><CirclePlus size={30} />เพิ่มงานแรก</button>}
      </div>

      <div className="quick">
        {TILES.slice(0, 3).map(([k, t]) => {
          const Icon = KIND_ICON[k]
          return <button key={k} onClick={() => onAdd(k)}><span><Icon size={17} /></span>{t}</button>
        })}
        <button className="more" aria-label="จดรายการอื่น" onClick={onMore}><LayoutGrid size={22} /></button>
      </div>

      {dues.length > 0 && <button className="panel debt" onClick={onPeople}><span>ค่าแรงค้างจ่าย {dues.length} คน</span><b>{m(dues.reduce((a, b) => a + b, 0))}</b></button>}
      {debts.length > 0 && <button className="panel debt" onClick={onPeople}><span>เงินเบิกค้างหัก {debts.length} คน</span><b>{m(debts.reduce((a, b) => a + b, 0))}</b></button>}

      <h2 className="with">รายการล่าสุด{d.tx.length > 8 && <button className="link" onClick={onAll}>ดูทั้งหมด</button>}</h2>
      {recent.length
        ? <div className="panel list"><Ledger flat hide={hide} list={recent} d={d} onOpen={onTx} /></div>
        : <p className="empty">ยังไม่มีรายการ แตะปุ่มดำด้านบนเพื่อจดเที่ยวแรกหรือค่าน้ำมันวันนี้</p>}
    </>
  )
}

export function AllTx({ d, onTx, onBack }: { d: Data; onTx: (t: Tx) => void; onBack: () => void }) {
  const [q, setQ] = useState('')
  const [kind, setKind] = useState<Kind | ''>('')
  const [max, setMax] = useState(40)
  const s = q.trim().toLowerCase()
  const list = d.tx.filter(t => (!kind || kindOf(t) === kind) && (!s || txText(t, d).includes(s))).sort(newest)
  return (
    <>
      <div className="back"><button aria-label="กลับ" onClick={onBack}><ChevronLeft size={26} /></button><h1>รายการทั้งหมด</h1></div>
      <label className="search"><Search size={19} /><input type="search" placeholder="ค้นหารถ งาน ชื่อคน" aria-label="ค้นหารายการ" value={q} onChange={e => { setQ(e.target.value); setMax(40) }} /></label>
      <div className="filter" role="group" aria-label="กรองประเภท">
        {([['', 'ทั้งหมด'], ...TILES.filter(t => t[0] !== 'ret')] as [Kind | '', string][]).map(([k, t]) => <button key={k} aria-pressed={k === kind} onClick={() => { setKind(k); setMax(40) }}>{t}</button>)}
      </div>
      {list.length ? <Ledger list={list.slice(0, max)} d={d} onOpen={onTx} /> : <p className="empty">{d.tx.length ? 'ไม่พบรายการที่ตรงกับตัวกรอง' : 'ยังไม่มีรายการ'}</p>}
      {list.length > max && <button className="btn alt full" onClick={() => setMax(max + 40)}>ดูเพิ่ม</button>}
    </>
  )
}
