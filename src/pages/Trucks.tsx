import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Empty, ErrorBox, Field, Modal, PageHeader, SearchBox, Spinner } from '../components/ui'
import { useAuth } from '../hooks/useAuth'
import { useLoad } from '../hooks/useLoad'
import { useUI } from '../hooks/useUI'
import { listClientOptions, listClients } from '../services/clients'
import { listTrucks, saveTruck } from '../services/trucks'
import { can } from '../lib/permissions'
import { TRUCK_TYPES } from '../lib/constants'
import { emptyToNull, fmtNum, numOrNull } from '../lib/format'
import { errMsg } from '../lib/errors'
import type { Role, Truck } from '../types'

async function loadClientChoices(role: Role) {
  if (role === 'tecnico') return listClientOptions()
  const all = await listClients()
  return all.map((c) => ({ id: c.id, name: c.name, document_id: c.document_id }))
}

export default function Trucks() {
  const { profile } = useAuth()
  const role = profile!.role
  const { data, loading, error, reload } = useLoad(listTrucks, [])
  const [q, setQ] = useState('')
  const [editing, setEditing] = useState<Truck | 'new' | null>(null)
  const canEdit = can.editClients(role)

  const rows = useMemo(() => {
    const t = q.trim().toLowerCase()
    return (data ?? []).filter((x) =>
      !t || x.plate.toLowerCase().includes(t) || x.brand.toLowerCase().includes(t) ||
      x.model.toLowerCase().includes(t) || (x.client?.name ?? '').toLowerCase().includes(t))
  }, [data, q])

  return (
    <>
      <PageHeader
        title="Camiones"
        subtitle={role === 'tecnico' ? 'Camiones que registraste o que tienes asignados.' : 'Camiones registrados y su cliente propietario.'}
        actions={<button className="btn btn-primary" onClick={() => setEditing('new')}>Nuevo camión</button>}
      />
      <div className="toolbar"><SearchBox value={q} onChange={setQ} placeholder="Buscar por placa, marca, modelo o cliente" /></div>
      {loading && !data ? <Spinner /> : error ? <ErrorBox text={error} onRetry={() => void reload()} /> : rows.length === 0 ? (
        <Empty text={q ? 'No hay camiones que coincidan con la búsqueda.' : 'Todavía no hay camiones registrados.'} />
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Placa</th><th>Marca y modelo</th><th>Año</th><th>Tipo</th><th className="num">Kilometraje</th>{role !== 'tecnico' && <th>Cliente</th>}<th /></tr></thead>
            <tbody>
              {rows.map((t) => (
                <tr key={t.id}>
                  <td><strong className="plate">{t.plate}</strong></td>
                  <td>{t.brand} {t.model}</td>
                  <td>{t.year ?? '—'}</td>
                  <td>{t.truck_type ?? '—'}</td>
                  <td className="num">{fmtNum(t.mileage)}</td>
                  {role !== 'tecnico' && <td>{t.client?.name ?? '—'}</td>}
                  <td className="row-actions">
                    {role !== 'tecnico' && <Link className="btn btn-sm" to={`/historial?placa=${encodeURIComponent(t.plate)}`}>Historial</Link>}
                    {canEdit && <button className="btn btn-sm" onClick={() => setEditing(t)}>Editar</button>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {editing && (
        <TruckModal role={role} truck={editing === 'new' ? null : editing} onClose={() => setEditing(null)} onDone={() => { setEditing(null); void reload() }} />
      )}
    </>
  )
}

function TruckModal({ role, truck, onClose, onDone }: { role: Role; truck: Truck | null; onClose: () => void; onDone: () => void }) {
  const ui = useUI()
  const { data: clients, loading } = useLoad(() => loadClientChoices(role), [role])
  const [f, setF] = useState({
    client_id: truck?.client_id ?? '', plate: truck?.plate ?? '', brand: truck?.brand ?? '', model: truck?.model ?? '',
    year: truck?.year ? String(truck.year) : '', truck_type: truck?.truck_type ?? '',
    mileage: truck?.mileage !== null && truck?.mileage !== undefined ? String(truck.mileage) : '', notes: truck?.notes ?? '',
  })
  const [busy, setBusy] = useState(false)
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value })

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!f.client_id) { ui.error('Selecciona el cliente propietario.'); return }
    setBusy(true)
    try {
      await saveTruck({
        client_id: f.client_id, plate: f.plate, brand: f.brand.trim(), model: f.model.trim(),
        year: numOrNull(f.year), truck_type: emptyToNull(f.truck_type), mileage: numOrNull(f.mileage), notes: emptyToNull(f.notes),
      }, truck?.id)
      ui.success(truck ? 'Camión actualizado' : 'Camión registrado')
      onDone()
    } catch (err) { ui.error(errMsg(err)); setBusy(false) }
  }

  return (
    <Modal title={truck ? 'Editar camión' : 'Nuevo camión'} onClose={onClose}>
      <form onSubmit={submit} className="form-grid">
        <Field label="Cliente propietario" wide hint={role === 'tecnico' ? '¿No aparece el cliente? Regístralo primero en Clientes.' : undefined}>
          <select className="input" value={f.client_id} onChange={set('client_id')} required disabled={loading || Boolean(truck)}>
            <option value="">{loading ? 'Cargando…' : 'Selecciona un cliente'}</option>
            {(clients ?? []).map((c) => <option key={c.id} value={c.id}>{c.name}{c.document_id ? ` (${c.document_id})` : ''}</option>)}
          </select>
        </Field>
        <Field label="Placa"><input className="input" value={f.plate} onChange={set('plate')} required maxLength={20} style={{ textTransform: 'uppercase' }} /></Field>
        <Field label="Tipo de camión">
          <select className="input" value={f.truck_type} onChange={set('truck_type')}>
            <option value="">—</option>
            {TRUCK_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
        </Field>
        <Field label="Marca"><input className="input" value={f.brand} onChange={set('brand')} required maxLength={60} /></Field>
        <Field label="Modelo"><input className="input" value={f.model} onChange={set('model')} required maxLength={60} /></Field>
        <Field label="Año (opcional)"><input className="input" type="number" min="1950" max="2100" value={f.year} onChange={set('year')} /></Field>
        <Field label="Kilometraje"><input className="input" type="number" min="0" value={f.mileage} onChange={set('mileage')} /></Field>
        <Field label="Observaciones" wide><textarea className="input" rows={2} value={f.notes} onChange={set('notes')} /></Field>
        <div className="modal-actions field-wide">
          <button type="button" className="btn" onClick={onClose}>Cancelar</button>
          <button className="btn btn-primary" disabled={busy}>{busy ? 'Guardando…' : 'Guardar'}</button>
        </div>
      </form>
    </Modal>
  )
}
