import { ChartNoAxesColumn, EllipsisVertical, HandCoins, House, Plus, Search, Truck, Wheat } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { newDraft, toDraft, type Draft, type Kind } from './lib/entry'
import type { Period } from './lib/calc'
import { FK, type Data, type EntCol, type Tx } from './lib/types'
import { icon } from './ui/icon'
import { useStore, type Store } from './lib/useStore'
import { Sheet } from './ui/Sheet'
import { Detail } from './views/Detail'
import { EntityForm } from './views/EntityForm'
import { EntryForm } from './views/EntryForm'
import { AllTx, Home, Tiles } from './views/Home'
import { Jobs, People, Trucks } from './views/Lists'
import { Stats } from './views/Stats'

const VIEWS = ['home', 'stats', 'jobs', 'people', 'trucks', 'list'] as const
type View = (typeof VIEWS)[number]
type Open =
  | { t: 'pick' }
  | { t: 'menu' }
  | { t: 'entry'; init: Draft }
  | { t: 'entity'; col: EntCol; id?: string }
  | { t: 'detail'; col: EntCol; id: string }

const fromHash = (): View => VIEWS.find(v => v === location.hash.slice(1)) ?? 'home'

const why = (e: unknown) => {
  const code = (e as { code?: string })?.code
  if (code === '42501' || code === 'PGRST301' || code === 'PGRST303') return 'หมดเวลาเข้าสู่ระบบ ออกแล้วเข้าใหม่อีกครั้ง'
  if (code?.startsWith('23')) return 'ข้อมูลไม่ครบหรือขัดกับรายการอื่น ตรวจแล้วบันทึกใหม่'
  return 'บันทึกไม่สำเร็จ ตรวจสัญญาณเน็ตแล้วกดอีกครั้ง'
}

export function App({ note, menu }: { note?: (s: Store & { data: Data }) => ReactNode; menu?: ReactNode }) {
  const { data, error, reload, save, remove } = useStore()
  const [view, setView] = useState<View>(fromHash)
  const [period, setPeriod] = useState<Period>('month')
  const [open, setOpen] = useState<Open | null>(null)
  const [toast, setToast] = useState<{ msg: string; undo?: () => Promise<void> } | null>(null)
  const timer = useRef(0)

  useEffect(() => {
    const on = () => { setView(fromHash()); scrollTo(0, 0) }
    addEventListener('hashchange', on)
    return () => removeEventListener('hashchange', on)
  }, [])

  if (!data) return (
    <div className="splash"><h1>CaneBook</h1><p role="status">{error || 'กำลังโหลดข้อมูล…'}</p>{error && <button className="btn" onClick={() => void reload()}>ลองอีกครั้ง</button>}</div>
  )

  const store = { data, save, remove }
  const say = (msg: string, undo?: () => Promise<void>) => {
    setToast({ msg, undo })
    clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setToast(null), undo ? 7000 : 3000)
  }
  const go = (v: View) => { location.hash = v }
  const close = () => setOpen(null)
  const saved = (msg: string) => { close(); say(msg) }
  const add = (kind: Kind, preset?: Partial<Draft>) => setOpen({ t: 'entry', init: newDraft(kind, data, preset) })
  const onTx = (t: Tx) => setOpen({ t: 'entry', init: toDraft(data.tx.find(x => x.id === t.trip) ?? t, data) })
  // ลบเที่ยวพร้อมน้ำมันที่ผูกไว้ เลิกทำได้ทั้งคู่
  const removeTx = async (t: Tx) => {
    const fuel = data.tx.find(x => x.trip === t.id)
    if (fuel) await remove('tx', fuel.id)
    await remove('tx', t.id)
    close()
    say('ลบรายการแล้ว', async () => { await save('tx', t); if (fuel) await save('tx', fuel) })
  }
  const lists = { d: data, onOpen: (col: EntCol, id: string) => setOpen({ t: 'detail', col, id }), onNew: (col: EntCol) => setOpen({ t: 'entity', col }) }

  const tab = (v: View, Icon: typeof House, text: string) =>
    <button aria-label={text} aria-current={view === v || (v === 'home' && view === 'list') ? 'page' : undefined} onClick={() => go(v)}><Icon size={21} /><span>{text}</span></button>

  return (
    <>
      <main className="wrap">
        {error && <p className="tip" role="status"><span>{error}</span><button onClick={() => void reload()}>ลองใหม่</button></p>}
        {view === 'home' && <>
          <header className="hello">
            <img src={icon} alt="" width="46" height="46" />
            <p><small>{new Date().toLocaleDateString('th-TH', { weekday: 'long', day: 'numeric', month: 'long' })}</small><b>CaneBook</b></p>
            <button aria-label="ค้นหารายการ" onClick={() => go('list')}><Search size={22} /></button>
            {menu && <button aria-label="บัญชีผู้ใช้" onClick={() => setOpen({ t: 'menu' })}><EllipsisVertical size={22} /></button>}
          </header>
          {note?.(store)}
          <Home {...lists} onAdd={k => add(k)} onMore={() => setOpen({ t: 'pick' })} onTx={onTx} onPeople={() => go('people')} onAll={() => go('list')} />
        </>}
        {view === 'list' && <AllTx d={data} onTx={onTx} onBack={() => go('home')} />}
        {view === 'stats' && <Stats d={data} />}
        {view === 'jobs' && <Jobs {...lists} />}
        {view === 'people' && <People {...lists} />}
        {view === 'trucks' && <Trucks {...lists} period={period} setPeriod={setPeriod} />}
      </main>

      <div className="dock">
        <nav aria-label="เมนูหลัก">
          {tab('home', House, 'หน้าแรก')}{tab('stats', ChartNoAxesColumn, 'สถิติ')}{tab('jobs', Wheat, 'งาน')}{tab('people', HandCoins, 'คนงาน')}{tab('trucks', Truck, 'รถ')}
        </nav>
        <button className="plus" aria-label="จดรายการ" onClick={() => setOpen({ t: 'pick' })}><Plus size={27} /></button>
      </div>

      {open?.t === 'menu' && <Sheet key="menu" title="บัญชีผู้ใช้" onClose={close}>{menu}</Sheet>}
      {open?.t === 'pick' && <Sheet key="pick" title="จดอะไร" onClose={close}><Tiles onAdd={k => add(k)} /></Sheet>}
      {open?.t === 'entry' && <EntryForm key="entry" init={open.init} store={store} why={why} onClose={close} onSaved={saved}
        onDelete={removeTx} />}
      {open?.t === 'entity' && <EntityForm key="entity" col={open.col} init={data[open.col].find(x => x.id === open.id) ?? {}} store={store} why={why} onClose={close} onSaved={saved} />}
      {open?.t === 'detail' && <Detail key={open.id} col={open.col} id={open.id} d={data} onClose={close} onTx={onTx}
        onAdd={k => add(k, { [FK[open.col]]: open.id })} onEdit={() => setOpen({ t: 'entity', col: open.col, id: open.id })}
        onToggleJob={async () => {
          const j = data.jobs.find(x => x.id === open.id)!
          try { await save('jobs', { ...j, done: !j.done }); saved(j.done ? 'เปิดงานอีกครั้งแล้ว' : 'ปิดงานแล้ว') } catch (e) { saved(why(e)) }
        }} />}

      {toast && <div className="toast" role="status">{toast.msg}{toast.undo && <button onClick={() => { const u = toast.undo!; setToast(null); u().then(() => say('นำรายการกลับมาแล้ว'), e => say(why(e))) }}>เลิกทำ</button>}</div>}
    </>
  )
}
