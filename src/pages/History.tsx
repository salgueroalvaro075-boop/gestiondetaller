import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { Badge, Card, Empty, ErrorBox, Field, KV, PageHeader, Spinner } from '../components/ui'
import { useLoad } from '../hooks/useLoad'
import { useUI } from '../hooks/useUI'
import { listClients } from '../services/clients'
import { listTrucks, listTrucksByClient } from '../services/trucks'
import { findOrderByNumber, listOrdersByClient, listOrdersByTruck } from '../services/orders'
import { ORDER_STATUS } from '../lib/constants'
import { fmtDate, fmtNum, orderLabel } from '../lib/format'
import { errMsg } from '../lib/errors'
import type { Truck, WorkOrder } from '../types'

type Tab = 'cliente' | 'camion' | 'orden'

function OrdersTable({ orders }: { orders: WorkOrder[] }) {
  if (orders.length === 0) return <Empty text="Sin órdenes registradas." />
  return (
    <div className="table-wrap">
      <table className="table">
        <thead><tr><th>Orden</th><th>Ingreso</th><th>Placa</th><th>Problema reportado</th><th>Estado</th><th>Finalizada</th><th /></tr></thead>
        <tbody>
          {orders.map((o) => (
            <tr key={o.id}>
              <td><strong>{orderLabel(o.order_number)}</strong></td>
              <td>{fmtDate(o.entry_date)}</td>
              <td>{o.truck?.plate ?? '—'}</td>
              <td className="clip">{o.reported_problem}</td>
              <td><Badge tone={ORDER_STATUS[o.status].tone}>{ORDER_STATUS[o.status].label}</Badge></td>
              <td>{fmtDate(o.finished_at)}</td>
              <td className="row-actions"><Link className="btn btn-sm" to={`/ordenes/${o.id}`}>Abrir</Link></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export default function History() {
  const [params] = useSearchParams()
  const initialTab: Tab = params.get('placa') ? 'camion' : 'cliente'
  const [tab, setTab] = useState<Tab>(initialTab)
  return (
    <>
      <PageHeader title="Historiales" subtitle="Consulta el historial de reparaciones por cliente, camión u orden." />
      <div className="toolbar">
        {([['cliente', 'Por cliente'], ['camion', 'Por camión / placa'], ['orden', 'Por número de orden']] as [Tab, string][]).map(([k, l]) => (
          <button key={k} className={`btn btn-sm ${tab === k ? 'btn-primary' : ''}`} onClick={() => setTab(k)}>{l}</button>
        ))}
      </div>
      {tab === 'cliente' && <ByClient initial={params.get('cliente') ?? ''} />}
      {tab === 'camion' && <ByTruck initial={params.get('placa') ?? ''} />}
      {tab === 'orden' && <ByOrder />}
    </>
  )
}

function ByClient({ initial }: { initial: string }) {
  const clients = useLoad(listClients, [])
  const [id, setId] = useState(initial)
  const orders = useLoad(() => (id ? listOrdersByClient(id) : Promise.resolve([] as WorkOrder[])), [id])
  const trucks = useLoad(() => (id ? listTrucksByClient(id) : Promise.resolve([] as Truck[])), [id])
  const c = (clients.data ?? []).find((x) => x.id === id)
  return (
    <>
      <Card>
        <Field label="Cliente">
          <select className="input" value={id} onChange={(e) => setId(e.target.value)}>
            <option value="">{clients.loading ? 'Cargando…' : 'Selecciona un cliente'}</option>
            {(clients.data ?? []).map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
          </select>
        </Field>
      </Card>
      {c && (
        <>
          <Card title={c.name}>
            <dl className="kv-grid">
              <KV label="Documento / NIT">{c.document_id ?? '—'}</KV><KV label="Teléfono">{c.phone ?? '—'}</KV>
              <KV label="Correo">{c.email ?? '—'}</KV><KV label="Dirección">{c.address ?? '—'}</KV>
            </dl>
          </Card>
          <Card title="Camiones del cliente">
            {trucks.loading ? <Spinner /> : (trucks.data ?? []).length === 0 ? <Empty text="Sin camiones." /> : (
              <div className="chips">{trucks.data!.map((t) => <span key={t.id} className="chip"><strong className="plate">{t.plate}</strong> {t.brand} {t.model}</span>)}</div>
            )}
          </Card>
          <Card title="Historial de reparaciones">
            {orders.loading ? <Spinner /> : orders.error ? <ErrorBox text={orders.error} /> : <OrdersTable orders={orders.data ?? []} />}
          </Card>
        </>
      )}
    </>
  )
}

function ByTruck({ initial }: { initial: string }) {
  const trucks = useLoad(listTrucks, [])
  const [q, setQ] = useState(initial)
  const [selected, setSelected] = useState<Truck | null>(null)
  const orders = useLoad(() => (selected ? listOrdersByTruck(selected.id) : Promise.resolve([] as WorkOrder[])), [selected?.id])
  const matches = (trucks.data ?? []).filter((t) => q.trim() && t.plate.toLowerCase().includes(q.trim().toLowerCase())).slice(0, 12)

  useEffect(() => {
    if (initial && trucks.data) {
      const exact = trucks.data.find((t) => t.plate.toLowerCase() === initial.toLowerCase())
      if (exact) setSelected(exact)
    }
  }, [initial, trucks.data])

  return (
    <>
      <Card>
        <Field label="Buscar por placa">
          <input className="input" value={q} onChange={(e) => { setQ(e.target.value); setSelected(null) }} placeholder="Escribe la placa" />
        </Field>
        {!selected && matches.length > 0 && (
          <div className="pick-list">
            {matches.map((t) => (
              <button key={t.id} className="pick pick-btn" onClick={() => { setSelected(t); setQ(t.plate) }}>
                <strong className="plate">{t.plate}</strong> <span>{t.brand} {t.model}</span> <span className="muted small">{t.client?.name}</span>
              </button>
            ))}
          </div>
        )}
        {!selected && q.trim() && matches.length === 0 && !trucks.loading && <p className="muted small">No se encontró ninguna placa con ese texto.</p>}
      </Card>
      {selected && (
        <>
          <Card title={`${selected.plate} · ${selected.brand} ${selected.model}`}>
            <dl className="kv-grid">
              <KV label="Cliente">{selected.client?.name ?? '—'}</KV><KV label="Año">{selected.year ?? '—'}</KV>
              <KV label="Tipo">{selected.truck_type ?? '—'}</KV><KV label="Kilometraje registrado">{fmtNum(selected.mileage)}</KV>
            </dl>
          </Card>
          <Card title="Historial de reparaciones">
            {orders.loading ? <Spinner /> : orders.error ? <ErrorBox text={orders.error} /> : <OrdersTable orders={orders.data ?? []} />}
          </Card>
        </>
      )}
    </>
  )
}

function ByOrder() {
  const ui = useUI()
  const nav = useNavigate()
  const [n, setN] = useState('')
  const [busy, setBusy] = useState(false)
  const go = async (e: React.FormEvent) => {
    e.preventDefault()
    const num = Number(n.replace(/\D/g, ''))
    if (!num) { ui.error('Escribe un número de orden válido.'); return }
    setBusy(true)
    try {
      const o = await findOrderByNumber(num)
      if (!o) ui.error(`No existe la orden ${orderLabel(num)}.`)
      else nav(`/ordenes/${o.id}`)
    } catch (err) { ui.error(errMsg(err)) } finally { setBusy(false) }
  }
  return (
    <Card>
      <form onSubmit={go} className="inline-form">
        <Field label="Número de orden"><input className="input" value={n} onChange={(e) => setN(e.target.value)} placeholder="Ej. 125 o OT-00125" /></Field>
        <button className="btn btn-primary" disabled={busy}>{busy ? 'Buscando…' : 'Buscar orden'}</button>
      </form>
    </Card>
  )
}
