import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Badge, Empty, ErrorBox, Field, Modal, PageHeader, SearchBox, Spinner } from '../components/ui'
import { useAuth } from '../hooks/useAuth'
import { useLoad } from '../hooks/useLoad'
import { useUI } from '../hooks/useUI'
import { listClients } from '../services/clients'
import { listTrucksByClient } from '../services/trucks'
import { createOrder, listOrders } from '../services/orders'
import { ORDER_STATUS, ORDER_STATUS_KEYS, PRIORITY_LABELS, PRIORITY_TONE } from '../lib/constants'
import { emptyToNull, fmtDate, numOrNull, orderLabel, todayISO } from '../lib/format'
import { errMsg } from '../lib/errors'
import type { OrderStatus, Priority } from '../types'

export default function Orders() {
  const { profile } = useAuth()
  const nav = useNavigate()
  const { data, loading, error, reload } = useLoad(listOrders, [])
  const [q, setQ] = useState('')
  const [status, setStatus] = useState<'' | OrderStatus>('')
  const [creating, setCreating] = useState(false)
  void profile

  const rows = useMemo(() => {
    const t = q.trim().toLowerCase().replace(/^ot-?0*/, '')
    return (data ?? []).filter((o) => {
      if (status && o.status !== status) return false
      if (!t) return true
      return String(o.order_number).includes(t) || (o.truck?.plate ?? '').toLowerCase().includes(q.trim().toLowerCase()) ||
        (o.client?.name ?? '').toLowerCase().includes(q.trim().toLowerCase())
    })
  }, [data, q, status])

  return (
    <>
      <PageHeader
        title="Órdenes de trabajo"
        subtitle="Ingreso de camiones, seguimiento y estado de cada reparación."
        actions={<button className="btn btn-primary" onClick={() => setCreating(true)}>Nueva orden</button>}
      />
      <div className="toolbar">
        <SearchBox value={q} onChange={setQ} placeholder="Buscar por número de orden, placa o cliente" />
        <select className="input" value={status} onChange={(e) => setStatus(e.target.value as '' | OrderStatus)} aria-label="Filtrar por estado">
          <option value="">Todos los estados</option>
          {ORDER_STATUS_KEYS.map((k) => <option key={k} value={k}>{ORDER_STATUS[k].label}</option>)}
        </select>
      </div>
      {loading && !data ? <Spinner /> : error ? <ErrorBox text={error} onRetry={() => void reload()} /> : rows.length === 0 ? (
        <Empty text={q || status ? 'No hay órdenes que coincidan con el filtro.' : 'Todavía no hay órdenes. Crea la primera con "Nueva orden".'} />
      ) : (
        <div className="table-wrap">
          <table className="table table-click">
            <thead><tr><th>Orden</th><th>Ingreso</th><th>Placa</th><th>Cliente</th><th>Problema reportado</th><th>Prioridad</th><th>Estado</th><th>Entrega estimada</th></tr></thead>
            <tbody>
              {rows.map((o) => (
                <tr key={o.id} onClick={() => nav(`/ordenes/${o.id}`)}>
                  <td><Link to={`/ordenes/${o.id}`} onClick={(e) => e.stopPropagation()}><strong>{orderLabel(o.order_number)}</strong></Link></td>
                  <td>{fmtDate(o.entry_date)}</td>
                  <td><strong className="plate">{o.truck?.plate ?? '—'}</strong></td>
                  <td>{o.client?.name ?? '—'}</td>
                  <td className="clip">{o.reported_problem}</td>
                  <td><Badge tone={PRIORITY_TONE[o.priority]}>{PRIORITY_LABELS[o.priority]}</Badge></td>
                  <td><Badge tone={ORDER_STATUS[o.status].tone}>{ORDER_STATUS[o.status].label}</Badge></td>
                  <td>{fmtDate(o.estimated_delivery)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {creating && (
        <NewOrderModal onClose={() => setCreating(false)} onDone={(id) => { setCreating(false); nav(`/ordenes/${id}`) }} />
      )}
    </>
  )
}

export function NewOrderModal({ onClose, onDone, clientId, truckId }: {
  onClose: () => void; onDone: (id: string) => void; clientId?: string; truckId?: string
}) {
  const ui = useUI()
  const { data: clients, loading } = useLoad(listClients, [])
  const [client, setClient] = useState(clientId ?? '')
  const trucks = useLoad(() => (client ? listTrucksByClient(client) : Promise.resolve([])), [client])
  const [truck, setTruck] = useState(truckId ?? '')
  const [f, setF] = useState({
    entry_date: todayISO(), entry_mileage: '', reported_problem: '', initial_diagnosis: '',
    priority: 'media' as Priority, estimated_delivery: '', notes: '',
  })
  const [busy, setBusy] = useState(false)
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value })

  const onTruck = (id: string) => {
    setTruck(id)
    const t = (trucks.data ?? []).find((x) => x.id === id)
    if (t?.mileage !== null && t?.mileage !== undefined && !f.entry_mileage) setF({ ...f, entry_mileage: String(t.mileage) })
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!client || !truck) { ui.error('Selecciona el cliente y el camión.'); return }
    setBusy(true)
    try {
      const o = await createOrder({
        client_id: client, truck_id: truck, entry_date: f.entry_date, entry_mileage: numOrNull(f.entry_mileage),
        reported_problem: f.reported_problem.trim(), initial_diagnosis: emptyToNull(f.initial_diagnosis),
        priority: f.priority, estimated_delivery: emptyToNull(f.estimated_delivery), notes: emptyToNull(f.notes),
      })
      ui.success(`Orden ${orderLabel(o.order_number)} creada`)
      onDone(o.id)
    } catch (err) { ui.error(errMsg(err)); setBusy(false) }
  }

  return (
    <Modal title="Nueva orden de trabajo" onClose={onClose} wide>
      <form onSubmit={submit} className="form-grid">
        <Field label="Cliente" hint="¿Cliente nuevo? Regístralo antes en Clientes y su camión en Camiones.">
          <select className="input" value={client} onChange={(e) => { setClient(e.target.value); setTruck('') }} required disabled={loading || Boolean(clientId)}>
            <option value="">{loading ? 'Cargando…' : 'Selecciona un cliente'}</option>
            {(clients ?? []).map((c) => <option key={c.id} value={c.id}>{c.name}{c.document_id ? ` (${c.document_id})` : ''}</option>)}
          </select>
        </Field>
        <Field label="Camión">
          <select className="input" value={truck} onChange={(e) => onTruck(e.target.value)} required disabled={!client || Boolean(truckId)}>
            <option value="">{!client ? 'Primero elige un cliente' : trucks.loading ? 'Cargando…' : (trucks.data ?? []).length ? 'Selecciona un camión' : 'Este cliente no tiene camiones'}</option>
            {(trucks.data ?? []).map((t) => <option key={t.id} value={t.id}>{t.plate} — {t.brand} {t.model}</option>)}
          </select>
        </Field>
        <Field label="Fecha de ingreso"><input className="input" type="date" value={f.entry_date} onChange={set('entry_date')} required /></Field>
        <Field label="Kilometraje de ingreso"><input className="input" type="number" min="0" value={f.entry_mileage} onChange={set('entry_mileage')} /></Field>
        <Field label="Problema reportado" wide><textarea className="input" rows={3} value={f.reported_problem} onChange={set('reported_problem')} required /></Field>
        <Field label="Diagnóstico inicial (opcional)" wide><textarea className="input" rows={2} value={f.initial_diagnosis} onChange={set('initial_diagnosis')} /></Field>
        <Field label="Prioridad">
          <select className="input" value={f.priority} onChange={set('priority')}>
            {(Object.keys(PRIORITY_LABELS) as Priority[]).map((p) => <option key={p} value={p}>{PRIORITY_LABELS[p]}</option>)}
          </select>
        </Field>
        <Field label="Fecha estimada de entrega"><input className="input" type="date" value={f.estimated_delivery} onChange={set('estimated_delivery')} min={f.entry_date} /></Field>
        <Field label="Observaciones" wide><textarea className="input" rows={2} value={f.notes} onChange={set('notes')} /></Field>
        <div className="modal-actions field-wide">
          <button type="button" className="btn" onClick={onClose}>Cancelar</button>
          <button className="btn btn-primary" disabled={busy}>{busy ? 'Creando…' : 'Crear orden'}</button>
        </div>
      </form>
    </Modal>
  )
}
