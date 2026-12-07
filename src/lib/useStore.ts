import { useCallback, useEffect, useRef, useState } from 'react'
import { backend } from './backend'
import type { Col, Data, Rec } from './types'

export type Store = {
  data: Data
  save: <C extends Col>(col: C, rec: Rec<C>) => Promise<void>
  remove: (col: Col, id: string) => Promise<void>
}

export function useStore() {
  const [data, setData] = useState<Data | null>(null)
  const [error, setError] = useState('')
  const edits = useRef(0)

  const reload = useCallback(async () => {
    const before = edits.current
    try {
      const d = await backend.load()
      // ถ้ามีการบันทึกระหว่างโหลด ผลที่ได้อาจเก่ากว่าบนจอ
      if (before === edits.current) setData(d)
      setError('')
    } catch {
      setError('โหลดข้อมูลล่าสุดไม่ได้ ตรวจสัญญาณเน็ต')
    }
  }, [])

  useEffect(() => {
    if (backend.watch) return backend.watch(d => setData(d))
    const wake = () => document.visibilityState === 'visible' && void reload()
    void reload()
    document.addEventListener('visibilitychange', wake)
    window.addEventListener('online', wake)
    return () => {
      document.removeEventListener('visibilitychange', wake)
      window.removeEventListener('online', wake)
    }
  }, [reload])

  const save: Store['save'] = async (col, rec) => {
    edits.current++
    await backend.put(col, rec)
    edits.current++
    setData(d => d && { ...d, [col]: [...(d[col] as { id: string }[]).filter(x => x.id !== rec.id), rec] })
  }
  const remove: Store['remove'] = async (col, id) => {
    edits.current++
    await backend.del(col, id)
    edits.current++
    setData(d => d && { ...d, [col]: (d[col] as { id: string }[]).filter(x => x.id !== id) })
  }
  return { data, error, reload, save, remove }
}
