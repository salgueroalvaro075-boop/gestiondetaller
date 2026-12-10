import { useState } from 'react'
import { Navigate } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'
import { errMsg } from '../lib/errors'
import { WORKSHOP } from '../lib/constants'
import { InstallButton } from '../components/PwaUI'

export default function Login() {
  const { session, profile, signIn } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (session && profile) return <Navigate to="/" replace />

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try { await signIn(email, password) } catch (err) { setError(errMsg(err)) } finally { setBusy(false) }
  }

  return (
    <div className="login-page">
      <div className="login-card">
        <div className="hazard" aria-hidden="true" />
        <div className="login-body">
          <h1>{WORKSHOP.name}</h1>
          <p className="muted">Ingresa con tu ID de usuario y contraseña.</p>
          <form onSubmit={submit} className="stack">
            <label className="field">
              <span className="field-label">ID de usuario o correo</span>
              <input className="input" type="text" autoCapitalize="none" autoCorrect="off" spellCheck={false} autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required autoFocus />
            </label>
            <label className="field">
              <span className="field-label">Contraseña</span>
              <input className="input" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
            </label>
            {error && <div className="error-box" role="alert"><p>{error}</p></div>}
            <button className="btn btn-primary btn-block" disabled={busy}>{busy ? 'Ingresando…' : 'Ingresar'}</button>
          </form>
          <InstallButton variant="primary" />
        </div>
      </div>
    </div>
  )
}
