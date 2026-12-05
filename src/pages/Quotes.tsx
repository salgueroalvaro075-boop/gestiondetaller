import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Badge, Empty, ErrorBox, Field, Modal, PageHeader, SearchBox, Spinner } from '../components/ui'
import { useLoad } from '../hooks/useLoad'
import { useUI } from '../hooks/useUI'
import { createQuote, listQuotes } from '../services/quotes'
import { listOrders } from '../services/orders'
import { QUOTE_STATUS } from '../lib/constants'
import { emptyToNull, fmtDate, fmtMoney, orderLabel, quoteLabel } from '../lib/format'
import { errMsg } from '../lib/errors'
import type { QuoteStatus } from '../types'

export default function Quotes() {
  const nav = useNavigate()
  const { data, loading, error, reload } = useLoad(listQuotes, [])
  const [q, setQ] = useState('')
  const [status, setStatus] = useState<'' | QuoteStatus>('')
  const [creating, setCreating] = useState(false)

  const rows = useMemo(() => {
    const t = q.trim().toLowerCase()
    return (data ?? []).filter((x) => {
      if (status && x.status !== status) return false
      if (!t) return true
      return quoteLabel(x.quote_number).toLowerCase().includes(t) || orderLabel(x.order?.order_number).toLowerCase().includes(t) ||
        (x.order?.client?.name ?? '').toLowerCase().includes(t) || (x.order?.truck?.plate ?? '').toLowerCase().includes(t)
    })
  }, [data, q, status])

  return (
    <>
      <PageHeader title="Cotizaciones" subtitle="Mano de obra y repuestos presupuestados por orden."
        actions={<button className="btn btn-primary" onClick={() => setCreating(true)}>Nueva cotización</button>} />
      <div className="toolbar">
        <SearchBox value={q} onChange={setQ} placeholder="Buscar por número, orden, cliente o placa" />
        <select className="input" value={status} onChange={(e) => setStatus(e.target.value as '' | QuoteStatus)} aria-label="Filtrar por estado">
          <option value="">Todos los estados</option>
          {(Object.keys(QUOTE_STATUS) as QuoteStatus[]).map((k) => <option key={k} value={k}>{QUOTE_STATUS[k].label}</option>)}
        </select>
      </div>
      {loading && !data ? <Spinner /> : error ? <ErrorBox text={error} onRetry={() => void reload()} /> : rows.length === 0 ? (
        <Empty text="No hay cotizaciones para mostrar." />
      ) : (
        <div className="table-wrap">
          <table className="table table-click">
            <thead><tr><th>Cotización</th><th>Fecha</th><th>Orden</th><th>Cliente</th><th>Placa</th><th>Estado</th><th className="num">Total</th></tr></thead>
            <tbody>
              {rows.map((x) => (
                <tr key={x.id} onClick={() => nav(`/cotizaciones/${x.id}`)}>
                  <td><Link to={`/cotizaciones/${x.id}`} onClick={(e) => e.stopPropagation()}><strong>{quoteLabel(x.quote_number)}</strong></Link></td>
                  <td>{fmtDate(x.created_at)}</td>
                  <td>{orderLabel(x.order?.order_number)}</td>
                  <td>{x.order?.client?.name ?? '—'}</td>
                  <td>{x.order?.truck?.plate ?? '—'}</td>
                  <td><Badge tone={QUOTE_STATUS[x.status].tone}>{QUOTE_STATUS[x.status].label}</Badge></td>
                  <td className="num">{fmtMoney(x.total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {creating && <NewQuote onClose={() => setCreating(false)} />}
    </>
  )
}

function NewQuote({ onClose }: { onClose: () => void }) {
  const ui = useUI()
  const nav = useNavigate()
  const { data: orders, loading } = useLoad(listOrders, [])
  const [orderId, setOrderId] = useState('')
  const [notes, setNotes] = useState('')
  const [busy, setBusy] = useState(false)
  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true)
    try {
      const q = await createQuote(orderId, emptyToNull(notes))
      nav(`/cotizaciones/${q.id}`)
    } catch (err) { ui.error(errMsg(err)); setBusy(false) }
  }
  return (
    <Modal title="Nueva cotización" onClose={onClose}>
      <form onSubmit={submit} className="form-grid">
        <Field label="Orden de trabajo" wide>
          <select className="input" value={orderId} onChange={(e) => setOrderId(e.target.value)} required disabled={loading}>
            <option value="">{loading ? 'Cargando…' : 'Selecciona una orden'}</option>
            {(orders ?? []).filter((o) => o.status !== 'cancelada').map((o) => (
              <option key={o.id} value={o.id}>{orderLabel(o.order_number)} — {o.truck?.plate} — {o.client?.name}</option>
            ))}
          </select>
        </Field>
        <Field label="Observaciones (opcional)" wide><textarea className="input" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} /></Field>
        <div className="modal-actions field-wide">
          <button type="button" className="btn" onClick={onClose}>Cancelar</button>
          <button className="btn btn-primary" disabled={busy}>{busy ? 'Creando…' : 'Crear cotización'}</button>
        </div>
      </form>
    </Modal>
  )
}
