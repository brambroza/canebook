import { useState } from 'react'
import { num } from '../lib/format'
import { ENT_LABEL, FK, PAY_TYPES, payOf, TRUCK_KINDS, type Data, type EntCol, type Job, type PayType, type Person, type Truck } from '../lib/types'
import type { Store } from '../lib/useStore'
import { Chips, Num, Text } from '../ui/Fields'
import { Sheet } from '../ui/Sheet'

type Any = Partial<Job & Person & Truck>

export function EntityForm({ col, init, store, why, onClose, onSaved }: {
  col: EntCol; init: Any; store: Store & { data: Data }; why: (e: unknown) => string; onClose: () => void; onSaved: (msg: string) => void
}) {
  const [x, setX] = useState<Record<string, string>>({
    name: init.name ?? '', owner: init.owner ?? '', mill: init.mill ?? '', rate: init.rate ? String(init.rate) : '', role: init.role ?? '', prate: init.rate && col === 'people' ? String(init.rate) : '', pay: col === 'people' ? payOf(init as Person) : 'day', kind: init.kind ?? TRUCK_KINDS[0],
  })
  const [id] = useState(() => init.id ?? crypto.randomUUID())
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const f = (k: string) => ({ id: `f-${k}`, value: x[k], onChange: (v: string) => { setErr(''); setX(p => ({ ...p, [k]: v })) } })
  const label = ENT_LABEL[col]
  const used = init.id ? store.data.tx.filter(t => t[FK[col]] === init.id || (col === 'people' && (t.cutter === init.id || t.loader === init.id))).length : 0

  async function run(job: () => Promise<void>, msg: string) {
    if (busy) return
    setBusy(true)
    try { await job(); onSaved(msg) } catch (e) { setErr(why(e)); setBusy(false) }
  }
  function submit() {
    const name = x.name.trim()
    if (!name) { setErr('ใส่ชื่อก่อนบันทึก'); document.getElementById('f-name')?.focus(); return }
    void run(() =>
      col === 'jobs' ? store.save('jobs', { id, name, owner: x.owner.trim(), mill: x.mill.trim(), rate: num(x.rate), done: init.done ?? false })
      : col === 'people' ? store.save('people', { id, name, role: x.role.trim(), rate: num(x.prate), pay: x.pay as PayType })
      : store.save('trucks', { id, name, kind: x.kind }), `บันทึก${label}แล้ว`)
  }

  return (
    <Sheet keep title={`${init.id ? 'แก้ไข' : 'เพิ่ม'}${label}`} onClose={onClose} onSubmit={submit} footer={
      <>{err && <p className="err" role="alert">{err}</p>}<button className="btn grow" disabled={busy}>บันทึก</button></>
    }>
      <Text label={col === 'trucks' ? 'ทะเบียนรถ' : col === 'jobs' ? 'ชื่องาน / แปลง' : 'ชื่อ'} maxLength={col === 'trucks' ? 60 : 120} {...f('name')} />
      {col === 'jobs' && <>
        <Num label="ราคา" unit="บาท/ตัน" {...f('rate')} />
        <Text label="เจ้าของไร่" {...f('owner')} /><Text label="โรงงานที่ส่ง" {...f('mill')} />
      </>}
      {col === 'people' && <>
        <Text label="หน้าที่" placeholder="เช่น ทีมตัด คนคีบ คนขับ" {...f('role')} />
        <Chips label="จ้างแบบ" {...f('pay')} options={PAY_TYPES.map(([k, t]) => [k, t])} />
        <Num label={x.pay === 'ton' ? 'ค่าแรงต่อตัน' : x.pay === 'cday' ? 'ค่าเหมาต่อวัน' : 'ค่าแรงต่อวัน'} unit={PAY_TYPES.find(t => t[0] === x.pay)![2]} {...f('prate')} />
        <p className="soft">{x.pay === 'ton' ? 'คิดจากตันในเที่ยวที่เลือกทีมนี้เป็นทีมตัดหรือคนคีบ' : 'คิดจากวันทำงานที่ลง (เต็มวันหรือครึ่งวัน)'}</p>
      </>}
      {col === 'trucks' && <Chips label="ประเภทรถ" {...f('kind')} options={TRUCK_KINDS.map(k => [k, k])} />}
      {init.id && (used
        ? <p className="soft">ลบไม่ได้เพราะมี {used} รายการผูกอยู่{col === 'jobs' ? ' ถ้างานจบแล้วให้ใช้ “ปิดงาน”' : ''}</p>
        : <button type="button" className="btn ghost" disabled={busy} onClick={() => void run(() => store.remove(col, id), `ลบ${label}แล้ว`)}>ลบ{label}</button>)}
    </Sheet>
  )
}
