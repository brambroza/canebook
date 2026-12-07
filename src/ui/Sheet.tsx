import { ChevronLeft } from 'lucide-react'
import { useEffect, useRef, type ReactNode } from 'react'

type Props = { title: string; onClose: () => void; children: ReactNode; footer?: ReactNode; onSubmit?: () => void; keep?: boolean }

/** แผ่นเลื่อนจากล่างจอ keep = แตะพื้นหลังแล้วไม่ปิด กันข้อมูลที่กรอกหาย */
export function Sheet({ title, onClose, children, footer, onSubmit, keep }: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = ref.current!
    if (!el.open) el.showModal()
    return () => el.close()
  }, [])
  const inner = (
    <>
      <div className="sheet-head">
        <button type="button" aria-label="ปิด" onClick={onClose}><ChevronLeft size={26} /></button>
        <h2>{title}</h2>
      </div>
      <div className="sheet-body">{children}</div>
      {footer && <div className="sheet-foot">{footer}</div>}
    </>
  )
  return (
    <dialog ref={ref} className="sheet" aria-label={title}
      onCancel={e => { e.preventDefault(); onClose() }}
      onClick={e => { if (!keep && e.target === e.currentTarget) onClose() }}>
      {onSubmit
        ? <form className="sheet-in" noValidate onSubmit={e => { e.preventDefault(); onSubmit() }}>{inner}</form>
        : <div className="sheet-in">{inner}</div>}
    </dialog>
  )
}
