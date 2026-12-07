import { Trash2 } from 'lucide-react'
import { useState } from 'react'
import { owed, recentFirst } from '../lib/calc'
import { change, KIND_LABEL, toTx, validate, type Draft, type Field } from '../lib/entry'
import { daysAgo, money, num } from '../lib/format'
import { IN_CATS, OTHER_CATS, REPAIRS, TRUCK_KINDS, type Data, type Tx } from '../lib/types'
import type { Store } from '../lib/useStore'
import { Amount, Chips, Num, Pick, Text } from '../ui/Fields'
import { Sheet } from '../ui/Sheet'

type Props = {
  init: Draft; store: Store & { data: Data }; why: (e: unknown) => string
  onClose: () => void; onSaved: (msg: string) => void; onDelete: (t: Tx) => Promise<void>
}

const same = (v: string): [string, string] => [v, v]

export function EntryForm({ init, store, why, onClose, onSaved, onDelete }: Props) {
  const d = store.data
  const [x, setX] = useState(init)
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const [pickDate, setPickDate] = useState(init.date !== daysAgo(0) && init.date !== daysAgo(1))
  const set = (f: Field) => (v: string) => { setErr(''); setX(p => change(p, f, v, d)) }
  const k = x.kind

  async function submit() {
    if (busy) return
    const bad = validate(x, d)
    if (bad) {
      setErr(bad.msg)
      const el = document.getElementById(`f-${bad.field}`)
      el?.focus()
      el?.scrollIntoView({ block: 'center' })
      return
    }
    setBusy(true)
    let y = x
    try {
      // เก็บ id ที่สร้างแล้วกลับเข้าฟอร์ม ถ้าขั้นถัดไปพลาดจะได้ไม่เพิ่มชื่อซ้ำ
      const done = (f: 'job' | 'truck' | 'person', id: string) => { y = { ...y, [f]: id }; setX(y) }
      if (y.job === '+') { const id = crypto.randomUUID(); await store.save('jobs', { id, name: y.jobNew.trim(), rate: k === 'in' ? num(y.rate) : 0 }); done('job', id) }
      if (y.truck === '+') { const id = crypto.randomUUID(); await store.save('trucks', { id, name: y.truckNew.trim(), kind: y.truckKind }); done('truck', id) }
      if (y.person === '+') { const id = crypto.randomUUID(); await store.save('people', { id, name: y.personNew.trim() }); done('person', id) }
      if (!y.id) { y = { ...y, id: crypto.randomUUID() }; setX(p => ({ ...p, id: y.id })) }
      const t = toTx(y, y.id!)
      await store.save('tx', t)
      onSaved(`บันทึก${KIND_LABEL[k]} ${money(t.amount)} บาทแล้ว`)
    } catch (e) {
      setErr(why(e))
      setBusy(false)
    }
  }

  const job = (none?: string) => (
    <Pick label="งาน" id="f-job" value={x.job} none={none} newName={x.jobNew} onNew={set('jobNew')} onChange={set('job')} addLabel="ชื่องาน / แปลง"
      items={recentFirst(d.jobs.filter(j => !j.done || j.id === x.job), d.tx, 'job')} />
  )
  const truck = (none?: string) => (
    <Pick label="รถ" id="f-truck" value={x.truck} none={none} newName={x.truckNew} onNew={set('truckNew')} onChange={set('truck')} addLabel="ทะเบียนรถ"
      items={recentFirst(d.trucks, d.tx, 'truck').map(t => ({ ...t, sub: t.kind }))}>
      <Chips label="ประเภทรถ" id="f-truckKind" value={x.truckKind} options={TRUCK_KINDS.map(same)} onChange={set('truckKind')} />
    </Pick>
  )
  const person = (label: string) => (
    <Pick label={label} id="f-person" value={x.person} newName={x.personNew} onNew={set('personNew')} onChange={set('person')} addLabel="ชื่อพนักงาน"
      items={recentFirst(d.people, d.tx, 'person').map(p => { const o = owed(d.tx, p.id, x.id); return { ...p, sub: o > 0 ? `ค้าง ${money(o)}` : p.role } })} />
  )
  const amount = (label = 'จำนวนเงิน') => <Amount label={label} id="f-amount" value={x.amount} onChange={set('amount')} />
  const odo = <Num label="เลขไมล์" unit="กม." id="f-odo" value={x.odo} onChange={set('odo')} />
  const debt = x.person && x.person !== '+' ? owed(d.tx, x.person, x.id) : 0

  return (
    <Sheet keep title={init.at ? `แก้ไข${KIND_LABEL[k]}` : KIND_LABEL[k]} onClose={onClose} onSubmit={submit} footer={
      <>
        {err && <p className="err" role="alert">{err}</p>}
        <div className="acts">
          {init.at && <button type="button" className="btn ghost" aria-label="ลบรายการนี้" disabled={busy}
            onClick={async () => { setBusy(true); try { await onDelete(d.tx.find(t => t.id === init.id)!) } catch (e) { setErr(why(e)); setBusy(false) } }}><Trash2 size={22} /></button>}
          <button className="btn grow" disabled={busy}>{busy ? 'กำลังบันทึก…' : 'บันทึก'}</button>
        </div>
      </>
    }>
      {k === 'in' && <>
        {amount()}
        {x.cat !== 'อื่น ๆ' && <div className="grid">
          <Num label="น้ำหนัก" unit="ตัน" id="f-tons" value={x.tons} onChange={set('tons')} />
          <Num label="ราคา" unit="บาท/ตัน" id="f-rate" value={x.rate} onChange={set('rate')} />
        </div>}
        <Chips label="ประเภท" id="f-cat" value={x.cat} options={IN_CATS.map(same)} onChange={set('cat')} />
        {job()}{truck('ไม่ระบุ')}
      </>}

      {k === 'fuel' && <>
        {amount()}
        <div className="grid">
          <Num label="จำนวน" unit="ลิตร" id="f-liters" value={x.liters} onChange={set('liters')} />
          <Num label="ราคา" unit="บาท/ลิตร" id="f-rate" value={x.rate} onChange={set('rate')} />
        </div>
        {truck()}
        <div className="grid">{odo}<Text label="ปั๊ม" id="f-shop" value={x.shop} onChange={set('shop')} maxLength={80} /></div>
        {job('ส่วนกลาง')}
      </>}

      {k === 'fix' && <>
        {amount('รวมทั้งหมด')}
        <div className="grid">
          <Num label="ค่าอะไหล่" unit="บาท" id="f-parts" value={x.parts} onChange={set('parts')} />
          <Num label="ค่าแรงช่าง" unit="บาท" id="f-labor" value={x.labor} onChange={set('labor')} />
        </div>
        {truck()}
        <Chips label="ซ่อมอะไร" id="f-part" value={x.part} options={REPAIRS.map(same)} onChange={set('part')} />
        <div className="grid"><Text label="อู่ / ร้าน" id="f-shop" value={x.shop} onChange={set('shop')} maxLength={80} />{odo}</div>
        {job('ส่วนกลาง')}
      </>}

      {k === 'other' && <>
        {amount()}
        <Chips label="จ่ายค่าอะไร" id="f-cat" value={x.cat} options={OTHER_CATS} onChange={set('cat')} />
        {job('ส่วนกลาง')}{truck('ไม่ระบุ')}
      </>}

      {(k === 'adv' || k === 'ret') && <>
        {amount(k === 'adv' ? 'จำนวนที่เบิก' : 'จำนวนที่คืน')}
        {person(k === 'adv' ? 'ใครเบิก' : 'ใครคืน')}
        {x.person && x.person !== '+' && <dl className="calc">
          <div><dt>ค้างอยู่เดิม</dt><dd>{money(debt)}</dd></div>
          <div className="t"><dt>{k === 'adv' ? 'ค้างรวมหลังเบิก' : 'เหลือค้าง'}</dt><dd>{money(k === 'adv' ? debt + num(x.amount) : debt - num(x.amount))}</dd></div>
        </dl>}
        {k === 'adv' && job('ไม่ระบุ')}
      </>}

      {k === 'wage' && <>
        {amount('ค่าแรงเต็มจำนวน')}
        {person('จ่ายให้ใคร')}
        <Num label={`หักเงินเบิก (ค้างอยู่ ${money(Math.max(0, debt))})`} unit="บาท" id="f-deduct" value={x.deduct} onChange={set('deduct')} />
        <dl className="calc"><div className="t"><dt>จ่ายจริง</dt><dd>{money(num(x.amount) - num(x.deduct))}</dd></div></dl>
        {job('ส่วนกลาง')}{truck('ไม่ระบุ')}
      </>}

      <Chips label="วันที่" id="f-day" value={pickDate ? 'pick' : x.date} options={[[daysAgo(0), 'วันนี้'], [daysAgo(1), 'เมื่อวาน'], ['pick', 'วันอื่น']]}
        onChange={v => { setPickDate(v === 'pick'); if (v !== 'pick') set('date')(v) }} />
      {pickDate && <Text label="เลือกวันที่" type="date" id="f-date" value={x.date} onChange={set('date')} />}
      <Text label={k === 'in' ? 'เลขใบชั่ง / หมายเหตุ' : 'หมายเหตุ'} id="f-note" value={x.note} onChange={set('note')} maxLength={200} />
    </Sheet>
  )
}
