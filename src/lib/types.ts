export type Job = { id: string; name: string; owner?: string; mill?: string; rate?: number; done?: boolean }
/** pay = วิธีจ้าง, rate = ค่าแรงต่อหน่วยของวิธีนั้น (บาท/วัน หรือ บาท/ตัน) */
export type PayType = 'day' | 'ton' | 'cday'
export type Person = { id: string; name: string; role?: string; rate?: number; pay?: PayType }
export type Truck = { id: string; name: string; kind: string }
export type TxType = 'in' | 'out' | 'adv' | 'wage' | 'ret' | 'work'

export type Tx = {
  id: string
  type: TxType
  date: string // YYYY-MM-DD ตามเวลาเครื่อง
  amount: number
  at: number
  note?: string
  job?: string
  truck?: string
  person?: string
  cat?: string
  tons?: number
  rate?: number
  liters?: number
  odo?: number
  part?: string
  parts?: number
  labor?: number
  shop?: string
  deduct?: number
  /** เที่ยว: ทีมตัด คนคีบ และค่าแรงต่อตันตอนที่จด */
  cutter?: string
  loader?: string
  cutRate?: number
  loadRate?: number
  /** น้ำมันที่จดพร้อมเที่ยว ชี้ไปที่ id ของเที่ยว */
  trip?: string
  /** ค่าแรงที่จ่ายเพื่อเคลียร์ค่าตัด/คีบค้าง (นับเป็นรายจ่ายไปแล้วตอนจดเที่ยว) */
  settle?: boolean
  /** วันทำงาน: จำนวนวัน (1 = เต็มวัน, 0.5 = ครึ่งวัน) คูณ rate = ค่าแรง */
  days?: number
}

export type Data = { jobs: Job[]; people: Person[]; trucks: Truck[]; tx: Tx[] }
export type Col = keyof Data
export type EntCol = 'jobs' | 'people' | 'trucks'
export type Rec<C extends Col> = Data[C][number]

export type Backend = {
  load(): Promise<Data>
  put<C extends Col>(col: C, rec: Rec<C>): Promise<void>
  del(col: Col, id: string): Promise<void>
  /** แจ้งเมื่อข้อมูลเปลี่ยนจากที่อื่น */
  watch?(onData: (d: Data) => void): () => void
}

export const PAY_TYPES: [PayType, string, string][] = [['day', 'รายวัน', 'บาท/วัน'], ['ton', 'เหมาต่อตัน', 'บาท/ตัน'], ['cday', 'เหมาต่อวัน', 'บาท/วัน']]
export const payOf = (p?: Person): PayType => p?.pay ?? (p?.rate ? 'ton' : 'day')
/** ฤดูหีบเริ่มเดือนนี้ (ตุลาคม) ถึงก่อนเดือนเดียวกันปีถัดไป */
export const SEASON_START = 10
export const TRUCK_KINDS = ['รถ 10 ล้อ', 'รถพ่วง']
export const IN_CATS = ['ค่าตัด+ขน', 'ค่าขน', 'ค่าตัด', 'อื่น ๆ']
export const OTHER_CATS: [string, string][] = [['food', 'ค่าอาหาร'], ['lease', 'ค่างวด/ค่าเช่า'], ['etc', 'อื่น ๆ']]
export const REPAIRS = ['ยาง', 'น้ำมันเครื่อง', 'เครื่องยนต์', 'เบรก', 'ช่วงล่าง', 'ไฟ/แบตเตอรี่', 'อื่น ๆ']
export const FK = { jobs: 'job', people: 'person', trucks: 'truck' } as const
export const ENT_LABEL = { jobs: 'งาน', people: 'พนักงาน', trucks: 'รถ' } as const
