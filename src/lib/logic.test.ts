import { describe, expect, it } from 'vitest'
import { kmPerLiter, owed, summarize } from './calc'
import { buckets, prevRange, rangeOf } from './range'
import { change, newDraft, toDraft, toTx, validate } from './entry'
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
      const back = toTx(toDraft(t), t.id)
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
