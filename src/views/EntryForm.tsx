import { Trash2 } from 'lucide-react'
import { useState } from 'react'
import { crewCost, crewPay, owed, recentFirst } from '../lib/calc'
import { change, KIND_LABEL, toTx, tripFuel, validate, workPeople, workTxs, type Draft, type Field } from '../lib/entry'
import { daysAgo, money, num } from '../lib/format'
import { IN_CATS, OTHER_CATS, PAY_TYPES, payOf, REPAIRS, TRUCK_KINDS, type Data, type Tx } from '../lib/types'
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
      if (k === 'work') {
        const list = workTxs(y, d, () => crypto.randomUUID())
        for (const t of list) await store.save('tx', t)
        onSaved(`ลงวันทำงาน ${list.length} คน รวม ${money(list.reduce((a, t) => a + t.amount, 0))} บาทแล้ว`)
        return
      }
      // เก็บ id ที่สร้างแล้วกลับเข้าฟอร์ม ถ้าขั้นถัดไปพลาดจะได้ไม่เพิ่มชื่อซ้ำ
      const done = (f: 'job' | 'truck' | 'person' | 'cutter' | 'loader', id: string) => { y = { ...y, [f]: id }; setX(y) }
      if (y.job === '+') { const id = crypto.randomUUID(); await store.save('jobs', { id, name: y.jobNew.trim(), rate: k === 'in' ? num(y.rate) : 0 }); done('job', id) }
      if (y.truck === '+') { const id = crypto.randomUUID(); await store.save('trucks', { id, name: y.truckNew.trim(), kind: y.truckKind }); done('truck', id) }
      if (y.person === '+') { const id = crypto.randomUUID(); await store.save('people', { id, name: y.personNew.trim() }); done('person', id) }
      if (y.cutter === '+') { const id = crypto.randomUUID(); await store.save('people', { id, name: y.cutterNew.trim(), role: 'ทีมตัด', rate: num(y.cutRate) }); done('cutter', id) }
      if (y.loader === '+') { const id = crypto.randomUUID(); await store.save('people', { id, name: y.loaderNew.trim(), role: 'คนคีบ', rate: num(y.loadRate) }); done('loader', id) }
      if (!y.id) { y = { ...y, id: crypto.randomUUID() }; setX(p => ({ ...p, id: y.id })) }
      const t = toTx(y, y.id!)
      await store.save('tx', t)
      // น้ำมันของเที่ยวเก็บเป็นรายการแยก ผูกกับเที่ยวด้วย trip
      const fuel = tripFuel(y, t, y.fuelId ?? crypto.randomUUID())
      if (fuel) { await store.save('tx', fuel); setX(p => ({ ...p, fuelId: fuel.id })) }
      else if (y.fuelId) { await store.remove('tx', y.fuelId); setX(p => ({ ...p, fuelId: undefined })) }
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
      items={recentFirst(d.people, d.tx, 'person').map(p => {
        const due = crewPay(d.tx, p.id, x.id).due, o = owed(d.tx, p.id, x.id)
        return { ...p, sub: due > 0 ? `ค้างจ่าย ${money(due)}` : o > 0 ? `เบิกค้าง ${money(o)}` : p.role }
      })} />
  )
  const crew = (f: 'cutter' | 'loader', label: string, rateField: 'cutRate' | 'loadRate', rateLabel: string) => <>
    <Pick label={label} id={`f-${f}`} value={x[f]} none="ไม่มี" newName={x[`${f}New`]} onNew={set(`${f}New`)} onChange={set(f)} addLabel={f === 'cutter' ? 'ชื่อทีมตัด' : 'ชื่อคนคีบ'}
      items={recentFirst(d.people, d.tx, f).sort((a, b) => Number(payOf(b) === 'ton') - Number(payOf(a) === 'ton')).map(p => ({ ...p, sub: p.rate ? `${money(p.rate)} บาท/ตัน` : p.role }))} />
    {x[f] && <Num label={rateLabel} unit="บาท/ตัน" id={`f-${rateField}`} value={x[rateField]} onChange={set(rateField)} />}
  </>
  const crewIds = x.crew.split(',').filter(Boolean)
  const toggle = (id: string) => set('crew')(init.at ? id : crewIds.includes(id) ? crewIds.filter(i => i !== id).join(',') : [...crewIds, id].join(','))
  const workSum = crewIds.reduce((a, i) => a + num(x.days) * (d.people.find(p => p.id === i)?.rate ?? 0), 0)
  const trip = k === 'in' && x.cat !== 'อื่น ๆ'
  const draftTrip = trip ? toTx(x, x.id ?? '') : null
  const cut = draftTrip ? crewCost({ ...draftTrip, loader: undefined }) : 0
  const load = draftTrip ? crewCost({ ...draftTrip, cutter: undefined }) : 0
  const pay = k === 'wage' && x.person && x.person !== '+' ? crewPay(d.tx, x.person, x.id) : null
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
          <button className="btn grow" disabled={busy}>{busy ? 'กำลังบันทึก…' : k === 'work' && !init.at && crewIds.length > 1 ? `บันทึก ${crewIds.length} คน` : 'บันทึก'}</button>
        </div>
      </>
    }>
      {trip && <>
        <div className="grid">
          <Num label="น้ำหนัก" unit="ตัน" id="f-tons" value={x.tons} onChange={set('tons')} />
          <Num label="ราคา" unit="บาท/ตัน" id="f-rate" value={x.rate} onChange={set('rate')} />
        </div>
        {amount('ค่าเที่ยว')}
        {truck('ไม่ระบุ')}
        {crew('cutter', 'ทีมตัด', 'cutRate', 'ค่าตัด')}
        {crew('loader', 'คนคีบ', 'loadRate', 'ค่าคีบ')}
        <div className="grid">
          <Num label="น้ำมันเที่ยวนี้" unit="ลิตร" id="f-fuelL" value={x.fuelL} onChange={set('fuelL')} />
          <Num label="เป็นเงิน" unit="บาท" id="f-fuelB" value={x.fuelB} onChange={set('fuelB')} />
        </div>
        {num(x.amount) > 0 && <dl className="calc">
          <div><dt>ค่าเที่ยว</dt><dd>{money(num(x.amount))}</dd></div>
          {cut > 0 && <div><dt>ค่าตัด</dt><dd>−{money(cut)}</dd></div>}
          {load > 0 && <div><dt>ค่าคีบ</dt><dd>−{money(load)}</dd></div>}
          {num(x.fuelB) > 0 && <div><dt>น้ำมัน</dt><dd>−{money(num(x.fuelB))}</dd></div>}
          <div className="t"><dt>เหลือเที่ยวนี้</dt><dd>{money(num(x.amount) - cut - load - num(x.fuelB))}</dd></div>
        </dl>}
        {job()}
      </>}
      {k === 'in' && <>
        {!trip && <>{amount()}{job()}{truck('ไม่ระบุ')}</>}
        <Chips label="ประเภทรายรับ" id="f-cat" value={x.cat} options={IN_CATS.map(same)} onChange={set('cat')} />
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

      {k === 'work' && <>
        <div className="group" role="group" aria-label="ใครมาทำงาน">
          <span className="label">{init.at ? 'ใครมาทำงาน' : `ใครมาทำงาน (เลือกได้หลายคน${crewIds.length ? `, เลือกแล้ว ${crewIds.length}` : ''})`}</span>
          <div className="chips">
            {workPeople(d).map((p, i) => {
              const unit = PAY_TYPES.find(t => t[0] === payOf(p))!
              return <button type="button" key={p.id} id={i ? undefined : 'f-crew'} aria-pressed={crewIds.includes(p.id)} onClick={() => toggle(p.id)}>
                {p.name}<small>{p.rate ? `${unit[1]} ${money(p.rate)} ${unit[2]}` : 'ยังไม่ตั้งค่าแรง'}</small></button>
            })}
          </div>
          {!d.people.length && <p className="soft">ยังไม่มีคนงาน เพิ่มได้ที่เมนูคนงาน</p>}
        </div>
        <Chips label="ทำงานกี่วัน" id="f-days" value={x.days} options={[['1', 'เต็มวัน'], ['0.5', 'ครึ่งวัน']]} onChange={set('days')} />
        {crewIds.length > 0 && <dl className="calc">
          {crewIds.map(i => { const p = d.people.find(q => q.id === i); return <div key={i}><dt>{p?.name}</dt><dd>{money(num(x.days) * (p?.rate ?? 0))}</dd></div> })}
          <div className="t"><dt>ค่าแรงรวม</dt><dd>{money(workSum)}</dd></div>
        </dl>}
        {job('ส่วนกลาง')}
      </>}

      {k === 'wage' && <>
        {person('จ่ายให้ใคร')}
        {pay && pay.earned > 0 && <Chips label="จ่ายค่าอะไร" id="f-pay" value={x.pay} onChange={set('pay')}
          options={[['due', `ค่าแรงค้าง ${money(Math.max(0, pay.due))}`], ['', 'ค่าแรงอื่น']]} />}
        {amount(x.pay === 'due' ? 'จ่ายค่าแรงค้าง' : 'ค่าแรงเต็มจำนวน')}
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
