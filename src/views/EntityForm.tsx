import { useState } from 'react'
import { num } from '../lib/format'
import { ENT_LABEL, FK, TRUCK_KINDS, type Data, type EntCol, type Job, type Person, type Truck } from '../lib/types'
import type { Store } from '../lib/useStore'
import { Chips, Num, Text } from '../ui/Fields'
import { Sheet } from '../ui/Sheet'

type Any = Partial<Job & Person & Truck>

export function EntityForm({ col, init, store, why, onClose, onSaved }: {
  col: EntCol; init: Any; store: Store & { data: Data }; why: (e: unknown) => string; onClose: () => void; onSaved: (msg: string) => void
}) {
  const [x, setX] = useState<Record<string, string>>({
    name: init.name ?? '', owner: init.owner ?? '', mill: init.mill ?? '', rate: init.rate ? String(init.rate) : '', role: init.role ?? '', prate: init.rate && !('owner' in init) ? String(init.rate) : '', kind: init.kind ?? TRUCK_KINDS[0],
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
      : col === 'people' ? store.save('people', { id, name, role: x.role.trim(), rate: num(x.prate) })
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
        <Num label="ค่าแรงต่อตัน (ทีมตัด / คนคีบ)" unit="บาท/ตัน" {...f('prate')} />
      </>}
      {col === 'trucks' && <Chips label="ประเภทรถ" {...f('kind')} options={TRUCK_KINDS.map(k => [k, k])} />}
      {init.id && (used
        ? <p className="soft">ลบไม่ได้เพราะมี {used} รายการผูกอยู่{col === 'jobs' ? ' ถ้างานจบแล้วให้ใช้ “ปิดงาน”' : ''}</p>
        : <button type="button" className="btn ghost" disabled={busy} onClick={() => void run(() => store.remove(col, id), `ลบ${label}แล้ว`)}>ลบ{label}</button>)}
    </Sheet>
  )
}
