import { useState } from 'react'
import { Card, Field, KV, PageHeader } from '../components/ui'
import { useAuth } from '../hooks/useAuth'
import { useUI } from '../hooks/useUI'
import { supabase } from '../lib/supabase'
import { changePassword } from '../services/users'
import { ROLE_LABELS } from '../lib/constants'
import { check, errMsg } from '../lib/errors'

export default function Profile() {
  const { profile, refreshProfile } = useAuth()
  const ui = useUI()
  const [name, setName] = useState(profile!.full_name)
  const [pw, setPw] = useState('')
  const [pw2, setPw2] = useState('')
  const [busy, setBusy] = useState(false)

  const saveName = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true)
    try {
      const { error } = await supabase.from('profiles').update({ full_name: name.trim() }).eq('id', profile!.id)
      check(error)
      await refreshProfile()
      ui.success('Perfil actualizado')
    } catch (err) { ui.error(errMsg(err)) } finally { setBusy(false) }
  }

  const savePw = async (e: React.FormEvent) => {
    e.preventDefault()
    if (pw.length < 6) { ui.error('La contraseña debe tener al menos 6 caracteres.'); return }
    if (pw !== pw2) { ui.error('Las contraseñas no coinciden.'); return }
    setBusy(true)
    try { await changePassword(pw); setPw(''); setPw2(''); ui.success('Contraseña cambiada') } catch (err) { ui.error(errMsg(err)) } finally { setBusy(false) }
  }

  return (
    <>
      <PageHeader title="Mi perfil" />
      <Card title="Mis datos">
        <dl className="kv-grid">
          <KV label="ID de usuario">{profile!.username ?? profile!.email ?? '—'}</KV>
          <KV label="Rol">{ROLE_LABELS[profile!.role]}</KV>
          <KV label="Especialidad">{profile!.specialty ?? '—'}</KV>
        </dl>
        <form onSubmit={saveName} className="inline-form">
          <Field label="Nombre completo"><input className="input" value={name} onChange={(e) => setName(e.target.value)} required /></Field>
          <button className="btn btn-primary" disabled={busy}>Guardar nombre</button>
        </form>
      </Card>
      <Card title="Cambiar contraseña">
        <form onSubmit={savePw} className="inline-form">
          <Field label="Nueva contraseña"><input className="input" type="password" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="new-password" /></Field>
          <Field label="Repetir contraseña"><input className="input" type="password" value={pw2} onChange={(e) => setPw2(e.target.value)} autoComplete="new-password" /></Field>
          <button className="btn btn-primary" disabled={busy}>Cambiar contraseña</button>
        </form>
      </Card>
    </>
  )
}
