import { useState } from 'react'
import { Badge, Empty, ErrorBox, Field, Modal, PageHeader, Spinner } from '../components/ui'
import { useAuth } from '../hooks/useAuth'
import { useLoad } from '../hooks/useLoad'
import { useUI } from '../hooks/useUI'
import { createUser, listProfiles, updateProfile } from '../services/users'
import { ROLE_LABELS, SPECIALTIES } from '../lib/constants'
import { fmtDate } from '../lib/format'
import { validateUsername } from '../lib/loginId'
import { errMsg } from '../lib/errors'
import type { Profile, Role } from '../types'

export default function Users() {
  const { profile } = useAuth()
  const ui = useUI()
  const { data, loading, error, reload } = useLoad(listProfiles, [])
  const [editing, setEditing] = useState<Profile | 'new' | null>(null)

  const toggle = async (p: Profile) => {
    const ok = await ui.confirm(
      p.is_active ? `¿Desactivar a ${p.full_name}? No podrá ingresar al sistema.` : `¿Reactivar a ${p.full_name}?`,
      { confirmLabel: p.is_active ? 'Desactivar' : 'Reactivar', danger: p.is_active },
    )
    if (!ok) return
    try { await updateProfile(p.id, { is_active: !p.is_active }); ui.success('Usuario actualizado'); void reload() } catch (e) { ui.error(errMsg(e)) }
  }

  return (
    <>
      <PageHeader title="Usuarios" subtitle="Crea cuentas y asigna roles y especialidades."
        actions={<button className="btn btn-primary" onClick={() => setEditing('new')}>Nuevo usuario</button>} />
      {loading && !data ? <Spinner /> : error ? <ErrorBox text={error} onRetry={() => void reload()} /> : !data || data.length === 0 ? <Empty text="No hay usuarios." /> : (
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Nombre</th><th>ID de usuario</th><th>Rol</th><th>Especialidad</th><th>Estado</th><th>Alta</th><th /></tr></thead>
            <tbody>
              {data.map((p) => (
                <tr key={p.id} className={p.is_active ? '' : 'row-off'}>
                  <td><strong>{p.full_name || '—'}</strong>{p.id === profile!.id && <span className="muted small"> (tú)</span>}</td>
                  <td>{p.username ?? p.email ?? '—'}</td>
                  <td>{ROLE_LABELS[p.role]}</td>
                  <td>{p.specialty ?? '—'}</td>
                  <td><Badge tone={p.is_active ? 'green' : 'red'}>{p.is_active ? 'Activo' : 'Desactivado'}</Badge></td>
                  <td>{fmtDate(p.created_at)}</td>
                  <td className="row-actions">
                    <button className="btn btn-sm" onClick={() => setEditing(p)}>Editar</button>
                    {p.id !== profile!.id && <button className="btn btn-sm btn-danger-ghost" onClick={() => void toggle(p)}>{p.is_active ? 'Desactivar' : 'Reactivar'}</button>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {editing && <UserModal user={editing === 'new' ? null : editing} self={editing !== 'new' && editing.id === profile!.id} onClose={() => setEditing(null)} onDone={() => { setEditing(null); void reload() }} />}
    </>
  )
}

function UserModal({ user, self, onClose, onDone }: { user: Profile | null; self: boolean; onClose: () => void; onDone: () => void }) {
  const ui = useUI()
  const [f, setF] = useState({ full_name: user?.full_name ?? '', username: user?.username ?? user?.email ?? '', password: '', role: (user?.role ?? 'tecnico') as Role, specialty: user?.specialty ?? '' })
  const [busy, setBusy] = useState(false)
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value })

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!user) {
      const bad = validateUsername(f.username)
      if (bad) { ui.error(bad); return }
      if (f.password.length < 6) { ui.error('La contraseña debe tener al menos 6 caracteres.'); return }
    }
    setBusy(true)
    try {
      const specialty = f.specialty ? f.specialty : null
      if (user) await updateProfile(user.id, { full_name: f.full_name.trim(), role: f.role, specialty })
      else await createUser({ full_name: f.full_name, username: f.username, password: f.password, role: f.role, specialty })
      ui.success(user ? 'Usuario actualizado' : 'Usuario creado')
      onDone()
    } catch (err) { ui.error(errMsg(err)); setBusy(false) }
  }

  return (
    <Modal title={user ? 'Editar usuario' : 'Nuevo usuario'} onClose={onClose}>
      <form onSubmit={submit} className="form-grid">
        <Field label="Nombre completo" wide><input className="input" value={f.full_name} onChange={set('full_name')} required maxLength={120} /></Field>
        <Field label="ID de usuario" wide hint={user ? 'El ID no se puede cambiar.' : 'Con este ID ingresará al sistema. Ej.: jperez (letras sin tilde, números, punto o guion).'}>
          <input className="input" value={f.username} onChange={set('username')} required disabled={Boolean(user)} autoCapitalize="none" autoCorrect="off" spellCheck={false} maxLength={60} />
        </Field>
        {!user && <Field label="Contraseña" wide hint="Mínimo 6 caracteres. Entrégala al usuario; podrá cambiarla en Mi perfil."><input className="input" type="text" value={f.password} onChange={set('password')} required minLength={6} autoComplete="new-password" /></Field>}
        <Field label="Rol" hint={self ? 'No puedes cambiar tu propio rol.' : 'Cualquier rol puede ser asignado a trabajos.'}>
          <select className="input" value={f.role} onChange={set('role')} disabled={self}>
            {(Object.keys(ROLE_LABELS) as Role[]).map((r) => <option key={r} value={r}>{ROLE_LABELS[r]}</option>)}
          </select>
        </Field>
        <Field label="Especialidad (opcional)">
          <select className="input" value={f.specialty} onChange={set('specialty')}>
            <option value="">Sin especificar</option>
            {SPECIALTIES.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </Field>
        <div className="modal-actions field-wide">
          <button type="button" className="btn" onClick={onClose}>Cancelar</button>
          <button className="btn btn-primary" disabled={busy}>{busy ? 'Guardando…' : 'Guardar'}</button>
        </div>
      </form>
    </Modal>
  )
}
