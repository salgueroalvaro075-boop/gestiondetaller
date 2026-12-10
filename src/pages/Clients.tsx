import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Empty, ErrorBox, Field, Modal, PageHeader, SearchBox, Spinner } from '../components/ui'
import { useAuth } from '../hooks/useAuth'
import { useLoad } from '../hooks/useLoad'
import { useUI } from '../hooks/useUI'
import { listClients, saveClient } from '../services/clients'
import { can } from '../lib/permissions'
import { emptyToNull, fmtDate } from '../lib/format'
import { errMsg } from '../lib/errors'
import type { Client } from '../types'

export default function Clients() {
  const { profile } = useAuth()
  const role = profile!.role
  const { data, loading, error, reload } = useLoad(listClients, [])
  const [q, setQ] = useState('')
  const [editing, setEditing] = useState<Client | 'new' | null>(null)
  const canEdit = can.editClients(role)

  const rows = useMemo(() => {
    const t = q.trim().toLowerCase()
    return (data ?? []).filter((c) => !t || c.name.toLowerCase().includes(t) || (c.phone ?? '').includes(t))
  }, [data, q])

  return (
    <>
      <PageHeader
        title="Clientes"
        subtitle={role === 'tecnico' ? 'Aquí ves los clientes que tú registraste.' : 'Clientes del taller y sus datos de contacto.'}
        actions={<button className="btn btn-primary" onClick={() => setEditing('new')}>Nuevo cliente</button>}
      />
      <div className="toolbar"><SearchBox value={q} onChange={setQ} placeholder="Buscar por nombre o teléfono" /></div>
      {loading && !data ? <Spinner /> : error ? <ErrorBox text={error} onRetry={() => void reload()} /> : rows.length === 0 ? (
        <Empty text={q ? 'No hay clientes que coincidan con la búsqueda.' : 'Todavía no hay clientes registrados.'} />
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Nombre / razón social</th><th>Teléfono</th><th>Observaciones</th><th>Registrado</th>{role !== 'tecnico' && <th>Por</th>}<th /></tr></thead>
            <tbody>
              {rows.map((c) => (
                <tr key={c.id}>
                  <td><strong>{c.name}</strong></td>
                  <td>{c.phone ?? '—'}</td>
                  <td className="clip">{c.notes ?? '—'}</td>
                  <td>{fmtDate(c.created_at)}</td>
                  {role !== 'tecnico' && <td>{c.creator?.full_name ?? '—'}</td>}
                  <td className="row-actions">
                    {role !== 'tecnico' && role !== undefined && <Link className="btn btn-sm" to={`/historial?cliente=${c.id}`}>Historial</Link>}
                    {(canEdit || c.created_by === profile!.id) && <button className="btn btn-sm" onClick={() => setEditing(c)}>Editar</button>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {editing && (
        <ClientModal client={editing === 'new' ? null : editing} onClose={() => setEditing(null)} onDone={() => { setEditing(null); void reload() }} />
      )}
    </>
  )
}

function ClientModal({ client, onClose, onDone }: { client: Client | null; onClose: () => void; onDone: () => void }) {
  const ui = useUI()
  const [f, setF] = useState({
    name: client?.name ?? '', phone: client?.phone ?? '', notes: client?.notes ?? '',
  })
  const [busy, setBusy] = useState(false)
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value })

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true)
    try {
      await saveClient({
        name: f.name.trim(), phone: emptyToNull(f.phone), notes: emptyToNull(f.notes),
      }, client?.id)
      ui.success(client ? 'Cliente actualizado' : 'Cliente registrado')
      onDone()
    } catch (err) { ui.error(errMsg(err)); setBusy(false) }
  }

  return (
    <Modal title={client ? 'Editar cliente' : 'Nuevo cliente'} onClose={onClose}>
      <form onSubmit={submit} className="form-grid">
        <Field label="Nombre o razón social" wide><input className="input" value={f.name} onChange={set('name')} required maxLength={200} /></Field>
        <Field label="Teléfono" wide><input className="input" value={f.phone} onChange={set('phone')} maxLength={40} /></Field>
        <Field label="Observaciones" wide><textarea className="input" rows={2} value={f.notes} onChange={set('notes')} /></Field>
        <div className="modal-actions field-wide">
          <button type="button" className="btn" onClick={onClose}>Cancelar</button>
          <button className="btn btn-primary" disabled={busy}>{busy ? 'Guardando…' : 'Guardar'}</button>
        </div>
      </form>
    </Modal>
  )
}
