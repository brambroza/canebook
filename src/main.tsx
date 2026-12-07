import type { Session } from '@supabase/supabase-js'
import { StrictMode, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { configured, supabase } from './lib/supabase'
import { Login } from './Login'
import './styles.css'

function Root() {
  const [session, setSession] = useState<Session | null | undefined>()
  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s))
    return () => data.subscription.unsubscribe()
  }, [])
  if (session === undefined) return <div className="splash"><h1>CaneBook</h1></div>
  if (!session) return <Login />
  // key ตามผู้ใช้ เพื่อไม่ให้ข้อมูลของคนก่อนค้างบนจอ
  return <App key={session.user.id} menu={
    <><p>{session.user.email}</p><button className="btn" onClick={() => void supabase.auth.signOut({ scope: 'local' })}>ออกจากระบบ</button></>
  } />
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {configured ? <Root /> : <div className="splash"><h1>CaneBook</h1><p>ยังไม่ได้ตั้งค่า VITE_SUPABASE_URL และ VITE_SUPABASE_KEY</p></div>}
  </StrictMode>,
)
