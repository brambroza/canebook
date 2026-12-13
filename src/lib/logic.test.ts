import { describe, expect, it } from 'vitest'
import { balance, crewPay, kmPerLiter, owed, profitBy, seasonKey, seasonText, summarize } from './calc'
import { buckets, prevRange, rangeOf } from './range'
import { change, newDraft, toDraft, toTx, tripFuel, validate, workTxs } from './entry'
import { r2 } from './format'
import type { Data, Tx } from './types'

const tx = (id: string, o: Partial<Tx>): Tx => ({ id, type: 'out', date: '2026-12-01', amount: 100, at: Number(id), ...o })
const data: Data = {
  jobs: [{ id: 'j', name: 'งาน', rate: 380 }],
  people: [{ id: 'p', name: 'สมชาย' }],
  trucks: [{ id: 't', name: '70-1234', kind: 'รถพ่วง' }],
  tx: [
    tx('1', { type: 'adv', person: 'p', amount: 3000 }),
    tx('2', { type: 'wage', person: 'p', amount: 5000, deduct: 1000 }),
    tx('3', { cat: 'fuel', truck: 't', amount: 3000, liters: 100, rate: 30, odo: 1000 }),
    tx('4', { cat: 'fuel', truck: 't', amount: 6000, liters: 200, rate: 30, odo: 1500 }),
    tx('5', { cat: 'fix', truck: 't', amount: 700 }),
    tx('6', { type: 'in', job: 'j', amount: 11400, tons: 30 }),
  ],
}

describe('ตัวเลขสรุป', () => {
  it('เงินเบิกไม่ถูกนับเป็นรายจ่ายซ้ำกับค่าแรง', () => {
    const s = summarize(data.tx)
    expect(s.out).toBe(5000 + 9000 + 700)
    expect(s.win).toBe(11400 - 14700)
  })
  it('ยอดค้าง = เบิก − หัก − คืน', () => expect(owed(data.tx, 'p')).toBe(2000))
  it('กม./ลิตร ไม่นับน้ำมันครั้งแรก', () => expect(kmPerLiter(data.tx, 't')).toBe(2.5))
  it('กม./ลิตร ไม่เดาเมื่อขาดจำนวนลิตร', () =>
    expect(kmPerLiter(data.tx.map(t => (t.id === '4' ? { ...t, liters: undefined } : t)), 't')).toBeNull())
})

describe('ฟอร์ม', () => {
  it('รายรับ ดึงราคางานแล้วคูณตัน', () => {
    expect(change(newDraft('in', data), 'tons', '30.5', data).amount).toBe('11590')
  })
  it('น้ำมัน จำราคาล่าสุด และคิดกลับได้ทั้งจากลิตรและจากเงิน', () => {
    const d = newDraft('fuel', data)
    expect(d.rate).toBe('30')
    expect(change(d, 'liters', '50', data).amount).toBe('1500')
    expect(change(d, 'amount', '2000', data).liters).toBe('66.67')
  })
  it('ซ่อม รวมอะไหล่กับค่าแรงช่าง', () => {
    const d = change(change(newDraft('fix', data), 'parts', '6000', data), 'labor', '800', data)
    expect(d.amount).toBe('6800')
    expect(validate(d, data)?.field).toBe('part')
    expect(change(d, 'amount', '7000', data).parts).toBe('')
  })
  it('ค่าแรง เติมยอดหักให้ และห้ามหักเกินยอดค้าง', () => {
    const d = change(change(newDraft('wage', data), 'person', 'p', data), 'amount', '1500', data)
    expect(d.deduct).toBe('1500')
    const e = change(d, 'amount', '9000', data)
    expect(e.deduct).toBe('2000')
    expect(validate(change(e, 'deduct', '2500', data), data)?.field).toBe('deduct')
  })
  it('แก้ไขรายการเดิมแล้วค่าไม่เพี้ยน', () => {
    for (const t of data.tx.filter(t => t.cat !== 'fix')) {
      const back = toTx(toDraft(t, data), t.id)
      for (const k of ['amount', 'liters', 'rate', 'odo', 'tons', 'person', 'date', 'at'] as const)
        if (t[k] !== undefined && !(k === 'rate' && t.type === 'in')) expect(back[k]).toBe(t[k])
    }
  })
})

describe('ช่วงเวลาในหน้าสถิติ', () => {
  it('สัปดาห์เริ่มอาทิตย์ และย้อนข้ามเดือน/ปีได้', () => {
    expect(rangeOf('week', 0, [], '2026-12-07')).toEqual({ from: '2026-12-06', to: '2026-12-12' })
    expect(rangeOf('week', 1, [], '2026-12-07')).toEqual({ from: '2026-11-29', to: '2026-12-05' })
    expect(rangeOf('month', 1, [], '2027-01-31')).toEqual({ from: '2026-12-01', to: '2026-12-31' })
  })
  it('เทียบช่วงที่ยังไม่จบด้วยจำนวนวันเท่ากัน', () => {
    expect(prevRange('week', 0, '2026-12-07')).toEqual({ from: '2026-11-29', to: '2026-11-30' })
    expect(prevRange('month', 0, '2027-03-30')).toEqual({ from: '2027-02-01', to: '2027-02-28' })
    expect(prevRange('month', 1, '2026-12-07')).toEqual({ from: '2026-10-01', to: '2026-10-31' })
  })
  it('กราฟรวมยอดตรงกับสรุป และไม่นับเงินเบิก', () => {
    const b = buckets(data.tx, { from: '2026-11-29', to: '2026-12-05' })
    expect(b).toHaveLength(7)
    expect(b.reduce((s, x) => s + x.out, 0)).toBe(summarize(data.tx).out)
    expect(b.reduce((s, x) => s + x.in, 0)).toBe(11400)
  })
  it('ช่วงยาวรวมเป็นรายเดือน', () => expect(buckets([], { from: '2026-11-15', to: '2027-03-02' }).map(b => b.key)).toEqual(['2026-11', '2026-12', '2027-01', '2027-02', '2027-03']))
})

describe('เที่ยว ทีมตัด และคนคีบ', () => {
  const d: Data = {
    jobs: [{ id: 'j', name: 'งาน', rate: 380 }],
    people: [{ id: 'cut', name: 'ทีมดาว', rate: 120 }, { id: 'load', name: 'กิตติ', rate: 20 }],
    trucks: [{ id: 't', name: 'อด 84-2724', kind: 'รถพ่วง' }],
    tx: [
      tx('1', { type: 'in', job: 'j', truck: 't', tons: 29.61, rate: 380, amount: 11251.8, cutter: 'cut', cutRate: 120, loader: 'load', loadRate: 20 }),
      tx('2', { type: 'in', job: 'j', truck: 't', tons: 27.62, rate: 380, amount: 10495.6, cutter: 'cut', cutRate: 120 }),
      tx('3', { cat: 'fuel', truck: 't', amount: 4426, liters: 112, rate: 39.52, trip: '1' }),
      tx('4', { type: 'adv', person: 'cut', amount: 1000 }),
      tx('5', { type: 'wage', person: 'cut', amount: 3000, deduct: 1000, settle: true }),
    ],
  }
  it('ค่าตัด/คีบนับเป็นค่าแรงตั้งแต่จดเที่ยว และจ่ายเคลียร์แล้วไม่นับซ้ำ', () => {
    const s = summarize(d.tx)
    expect(s.wage).toBe(r2(57.23 * 120 + 29.61 * 20))
    expect(s.out).toBe(r2(s.wage + 4426))
  })
  it('ค้างจ่ายต่อคน', () => {
    expect(crewPay(d.tx, 'cut')).toEqual({ tons: 57.23, days: 0, earned: 6867.6, paid: 3000, due: 3867.6 })
    expect(crewPay(d.tx, 'load').due).toBe(592.2)
    expect(owed(d.tx, 'cut')).toBe(0)
  })
  it('เที่ยวใหม่ใช้ทีมชุดเดิม คิดเงินและน้ำมันให้', () => {
    let x = newDraft('in', d)
    expect([x.truck, x.cutter, x.cutRate, x.loader]).toEqual(['t', 'cut', '120', ''])
    x = change(change(x, 'tons', '37.74', d), 'fuelL', '101', d)
    expect(x.amount).toBe('14341.2')
    expect(x.fuelB).toBe('3991.52')
    const t = toTx(x, 'n')
    expect(t.loader).toBeUndefined()
    expect(tripFuel(x, t, 'f')).toMatchObject({ trip: 'n', truck: 't', amount: 3991.52, liters: 101, rate: 39.52 })
  })
  it('แก้ไขเที่ยวแล้วดึงน้ำมันที่ผูกไว้กลับมา', () => {
    const x = toDraft(d.tx[0], d)
    expect([x.fuelId, x.fuelL, x.fuelB, x.cutter, x.cutRate]).toEqual(['3', '112', '4426', 'cut', '120'])
    expect(tripFuel({ ...x, fuelB: '', fuelL: '' }, toTx(x, '1'), '3')).toBeNull()
  })
  it('ใส่น้ำมันไม่ครบ หรือไม่มีค่าตัด ไม่ให้บันทึก', () => {
    const x = change(newDraft('in', d), 'tons', '10', d)
    expect(validate({ ...x, fuelL: '50' }, d)?.field).toBe('fuelB')
    expect(validate({ ...x, cutRate: '' }, d)?.field).toBe('cutRate')
  })
  it('จ่ายค่าแรงทีมตัด เติมยอดค้างให้ และห้ามจ่ายเกิน', () => {
    const x = newDraft('wage', d, { person: 'cut' })
    expect([x.pay, x.amount]).toEqual(['due', '3867.6'])
    expect(validate({ ...x, amount: '5000' }, d)?.field).toBe('amount')
    expect(toTx(x, 'w').settle).toBe(true)
  })
})

describe('จ้างรายวัน เหมา และคงเหลือ', () => {
  const d: Data = {
    jobs: [{ id: 'j', name: 'งาน' }],
    people: [{ id: 'a', name: 'แดง', pay: 'day', rate: 350 }, { id: 'b', name: 'ดำ', pay: 'day', rate: 400 }, { id: 'c', name: 'ทีมดาว', pay: 'ton', rate: 120 }],
    trucks: [],
    tx: [
      tx('1', { type: 'work', person: 'a', days: 1, rate: 350, amount: 350, job: 'j', date: '2026-10-05' }),
      tx('2', { type: 'work', person: 'a', days: 0.5, rate: 350, amount: 175, job: 'j', date: '2026-12-05' }),
      tx('3', { type: 'adv', person: 'a', amount: 300, date: '2026-12-05' }),
      tx('4', { type: 'in', job: 'j', tons: 10, rate: 380, amount: 3800, cutter: 'c', cutRate: 120, date: '2026-09-28' }),
    ],
  }
  it('วันทำงานนับเป็นค่าแรง และคงเหลือหักเงินเบิก', () => {
    expect(summarize(d.tx).wage).toBe(350 + 175 + 1200)
    expect(balance(d.tx, 'a')).toMatchObject({ days: 1.5, earned: 525, due: 525, adv: 300, net: 225 })
    expect(balance(d.tx, 'c')).toMatchObject({ tons: 10, earned: 1200, net: 1200 })
  })
  it('ลงวันทำงานหลายคนพร้อมกัน ใช้คนชุดเดิม และค่าแรงตามคน', () => {
    const x = newDraft('work', d)
    expect([x.crew, x.days, x.job]).toEqual(['a', '1', 'j'])
    const list = workTxs({ ...x, crew: 'a,b', days: '0.5' }, d, () => 'n')
    expect(list.map(t => [t.person, t.amount])).toEqual([['a', 175], ['b', 200]])
    expect(validate({ ...x, crew: 'c' }, d)).toBeNull()
    expect(validate({ ...x, crew: '' }, d)?.field).toBe('crew')
  })
  it('กำไรต่อเดือนและต่อฤดู (ฤดูเริ่ม ต.ค.)', () => {
    expect(seasonKey('2026-10-01')).toBe('2026')
    expect(seasonKey('2027-09-30')).toBe('2026')
    expect(seasonText('2026')).toBe('ฤดู 2569/70')
    expect(profitBy(d, 'season').map(r => [r.key, r.sum.win])).toEqual([['2026', -525], ['2025', 2600]])
    expect(profitBy(d, 'month').map(r => r.key)).toEqual(['2026-12', '2026-10', '2026-09'])
    expect(profitBy(d, 'job')[0].sum.win).toBe(3800 - 1200 - 525)
  })
})
