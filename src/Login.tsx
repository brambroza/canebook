import { useState } from 'react'
import { supabase } from './lib/supabase'
import { Text } from './ui/Fields'
import { icon } from './ui/icon'

export function Login() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  return (
    <form className="splash login" noValidate onSubmit={async e => {
      e.preventDefault()
      if (!email.trim() || !password) return setErr('ใส่อีเมลและรหัสผ่าน')
      setBusy(true)
      setErr('')
      const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
      if (error) setErr(error.code === 'invalid_credentials' ? 'อีเมลหรือรหัสผ่านไม่ถูกต้อง' : 'เข้าสู่ระบบไม่ได้ ตรวจสัญญาณเน็ตแล้วลองใหม่')
      setBusy(false)
    }}>
      <img src={icon} alt="" width="76" height="76" />
      <div><h1>CaneBook</h1><p>บัญชีรถอ้อย</p></div>
      <div className="login-card">
        <Text label="อีเมล" type="email" id="email" autoComplete="username" value={email} onChange={setEmail} />
        <Text label="รหัสผ่าน" type="password" id="password" autoComplete="current-password" value={password} onChange={setPassword} />
        {err && <p className="err" role="alert">{err}</p>}
        <button className="btn full" disabled={busy}>{busy ? 'กำลังเข้าสู่ระบบ…' : 'เข้าสู่ระบบ'}</button>
      </div>
    </form>
  )
}
