import { supabase } from './supabase'
import type { Backend, Col, Data, Job, Person, Truck, Tx } from './types'

const TABLE: Record<Col, string> = { jobs: 'jobs', people: 'people', trucks: 'trucks', tx: 'entries' }
const PAGE = 1000 // เพดานแถวต่อ request ของ Supabase

async function all(table: string): Promise<any[]> {
  const rows: any[] = []
  for (;;) {
    const { data, error } = await supabase.from(table).select('*').order('id').range(rows.length, rows.length + PAGE - 1)
    if (error) throw error
    rows.push(...data)
    if (data.length < PAGE) return rows
  }
}

const clean = (r: Record<string, any>) =>
  Object.fromEntries(Object.entries(r).filter(([k, v]) => v !== null && k !== 'user_id' && k !== 'created_at'))

function fromRow(r: any): Tx {
  const { job_id, truck_id, person_id, cutter_id, loader_id, cut_rate, load_rate, trip_id, settle, ...rest } = clean(r)
  return {
    ...rest, job: job_id, truck: truck_id, person: person_id, cutter: cutter_id, loader: loader_id,
    cutRate: cut_rate, loadRate: load_rate, trip: trip_id, settle: settle || undefined, at: Date.parse(r.created_at),
  } as Tx
}

function toRow(t: Tx) {
  // ส่ง null ชัดเจน เพื่อให้การแก้ไขล้างค่าเดิมได้
  const n = <T,>(v: T | undefined | '') => (v === undefined || v === '' ? null : v)
  return {
    id: t.id, type: t.type, date: t.date, amount: t.amount, note: t.note ?? '', cat: n(t.cat),
    job_id: n(t.job), truck_id: n(t.truck), person_id: n(t.person),
    tons: n(t.tons), rate: n(t.rate), liters: n(t.liters), odo: n(t.odo),
    part: n(t.part), parts: n(t.parts), labor: n(t.labor), shop: n(t.shop),
    cutter_id: n(t.cutter), loader_id: n(t.loader), cut_rate: n(t.cutRate), load_rate: n(t.loadRate), trip_id: n(t.trip), settle: t.settle ?? false,
    days: n(t.days), deduct: t.deduct ?? 0, created_at: new Date(t.at).toISOString(),
  }
}

export const backend: Backend = {
  async load(): Promise<Data> {
    const [jobs, people, trucks, entries] = await Promise.all(['jobs', 'people', 'trucks', 'entries'].map(all))
    return { jobs: jobs.map(clean) as Job[], people: people.map(clean) as Person[], trucks: trucks.map(clean) as Truck[], tx: entries.map(fromRow) }
  },
  async put(col, rec) {
    const row: Record<string, unknown> = col === 'tx' ? toRow(rec as Tx) : col === 'people' ? { rate: 0, pay: 'day', ...rec } : rec
    const { error } = await supabase.from(TABLE[col]).upsert(row)
    if (error) throw error
  },
  async del(col, id) {
    const { error } = await supabase.from(TABLE[col]).delete().eq('id', id)
    if (error) throw error
  },
}
