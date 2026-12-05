import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Badge, Card, Empty, ErrorBox, Field, Modal, PageHeader, Spinner } from '../components/ui'
import { useLoad } from '../hooks/useLoad'
import { useUI } from '../hooks/useUI'
import { addQuoteItem, deleteQuoteItem, getQuote, listQuoteItems, updateQuote, updateQuoteItem } from '../services/quotes'
import { QUOTE_STATUS } from '../lib/constants'
import { emptyToNull, fmtDate, fmtMoney, orderLabel, quoteLabel } from '../lib/format'
import { errMsg } from '../lib/errors'
import type { QuoteItem, QuoteStatus } from '../types'

export default function QuoteDetail() {
  const { id = '' } = useParams()
  const ui = useUI()
  const quote = useLoad(() => getQuote(id), [id])
  const items = useLoad(() => listQuoteItems(id), [id])
  const [editing, setEditing] = useState<QuoteItem | 'new' | null>(null)
  const [notes, setNotes] = useState<string | null>(null)

  const q = quote.data
  if (quote.loading && !q) return <Spinner />
  if (quote.error || !q) return <ErrorBox text={quote.error ?? 'No se encontró la cotización.'} onRetry={() => void quote.reload()} />

  const open = q.status === 'borrador' || q.status === 'enviada'
  const refresh = () => { void quote.reload(); void items.reload() }

  const setStatus = async (s: QuoteStatus) => {
    if (!(await ui.confirm(`¿Cambiar el estado de la cotización a "${QUOTE_STATUS[s].label}"?${s === 'aprobada' || s === 'rechazada' ? ' Después ya no se podrán editar sus líneas.' : ''}`, { confirmLabel: 'Cambiar estado', danger: s === 'rechazada' }))) return
    try { await updateQuote(q.id, { status: s }); ui.success('Estado actualizado'); refresh() } catch (e) { ui.error(errMsg(e)) }
  }
  const saveNotes = async () => {
    try { await updateQuote(q.id, { notes: emptyToNull(notes) }); ui.success('Observaciones guardadas'); setNotes(null); refresh() } catch (e) { ui.error(errMsg(e)) }
  }
  const remove = async (it: QuoteItem) => {
    if (!(await ui.confirm(`¿Quitar la línea "${it.description}"?`, { danger: true, confirmLabel: 'Quitar' }))) return
    try { await deleteQuoteItem(it.id); refresh() } catch (e) { ui.error(errMsg(e)) }
  }

  const labor = (items.data ?? []).filter((i) => i.item_type === 'mano_obra')
  const parts = (items.data ?? []).filter((i) => i.item_type === 'repuesto')

  const Section = ({ title, rows }: { title: string; rows: QuoteItem[] }) => (
    <>
      <tr className="sub-head"><td colSpan={5}>{title}</td></tr>
      {rows.length === 0 && <tr><td colSpan={5} className="muted small">Sin líneas.</td></tr>}
      {rows.map((it) => (
        <tr key={it.id}>
          <td>{it.description}</td>
          <td className="num">{it.quantity}</td>
          <td className="num">{fmtMoney(it.unit_price)}</td>
          <td className="num">{fmtMoney(it.amount)}</td>
          <td className="row-actions">
            {open && <><button className="btn btn-sm" onClick={() => setEditing(it)}>Editar</button><button className="btn btn-sm btn-danger-ghost" onClick={() => void remove(it)}>Quitar</button></>}
          </td>
        </tr>
      ))}
    </>
  )

  return (
    <>
      <PageHeader
        title={`Cotización ${quoteLabel(q.quote_number)}`}
        subtitle={`${orderLabel(q.order?.order_number)} · ${q.order?.client?.name ?? ''} · ${q.order?.truck?.plate ?? ''} · ${fmtDate(q.created_at)}`}
        actions={<><Link className="btn" to="/cotizaciones">Volver</Link><Link className="btn" to={`/ordenes/${q.order_id}`}>Ver orden</Link></>}
      />
      <Card title="Estado">
        <div className="status-row">
          <Badge tone={QUOTE_STATUS[q.status].tone}>{QUOTE_STATUS[q.status].label}</Badge>
          {(Object.keys(QUOTE_STATUS) as QuoteStatus[]).filter((s) => s !== q.status).map((s) => (
            <button key={s} className="btn btn-sm" onClick={() => void setStatus(s)}>Marcar como {QUOTE_STATUS[s].label.toLowerCase()}</button>
          ))}
        </div>
        {!open && <p className="muted small">Las líneas de una cotización aprobada o rechazada no se modifican. Para editarlas vuelve a ponerla en borrador.</p>}
      </Card>

      <Card title="Detalle" actions={open && <button className="btn btn-primary btn-sm" onClick={() => setEditing('new')}>Agregar línea</button>}>
        {items.loading && !items.data ? <Spinner /> : (items.data ?? []).length === 0 ? <Empty text="Agrega mano de obra y repuestos con precios." /> : (
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Descripción</th><th className="num">Cantidad</th><th className="num">Precio unitario</th><th className="num">Importe</th><th /></tr></thead>
              <tbody>
                <Section title="Mano de obra" rows={labor} />
                <Section title="Repuestos" rows={parts} />
              </tbody>
              <tfoot>
                <tr><td colSpan={3} className="num">Subtotal mano de obra</td><td className="num">{fmtMoney(q.labor_subtotal)}</td><td /></tr>
                <tr><td colSpan={3} className="num">Subtotal repuestos</td><td className="num">{fmtMoney(q.parts_subtotal)}</td><td /></tr>
                <tr className="total-row"><td colSpan={3} className="num"><strong>Total</strong></td><td className="num"><strong>{fmtMoney(q.total)}</strong></td><td /></tr>
              </tfoot>
            </table>
          </div>
        )}
      </Card>

      <Card title="Observaciones">
        <textarea className="input" rows={3} value={notes ?? q.notes ?? ''} onChange={(e) => setNotes(e.target.value)} />
        {notes !== null && <div className="modal-actions"><button className="btn" onClick={() => setNotes(null)}>Descartar</button><button className="btn btn-primary" onClick={() => void saveNotes()}>Guardar observaciones</button></div>}
      </Card>

      {editing && (
        <LineModal quoteId={q.id} item={editing === 'new' ? null : editing} onClose={() => setEditing(null)} onDone={() => { setEditing(null); refresh() }} />
      )}
    </>
  )
}

function LineModal({ quoteId, item, onClose, onDone }: { quoteId: string; item: QuoteItem | null; onClose: () => void; onDone: () => void }) {
  const ui = useUI()
  const [type, setType] = useState<'mano_obra' | 'repuesto'>(item?.item_type ?? 'mano_obra')
  const [description, setDescription] = useState(item?.description ?? '')
  const [quantity, setQuantity] = useState(item ? String(item.quantity) : '1')
  const [price, setPrice] = useState(item ? String(item.unit_price) : '')
  const [busy, setBusy] = useState(false)
  const total = (Number(quantity) || 0) * (Number(price) || 0)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true)
    try {
      const input = { item_type: type, description: description.trim(), quantity: Number(quantity), unit_price: Number(price) }
      if (item) await updateQuoteItem(item.id, input); else await addQuoteItem(quoteId, input)
      onDone()
    } catch (err) { ui.error(errMsg(err)); setBusy(false) }
  }

  return (
    <Modal title={item ? 'Editar línea' : 'Agregar línea'} onClose={onClose}>
      <form onSubmit={submit} className="form-grid">
        <Field label="Tipo">
          <select className="input" value={type} onChange={(e) => setType(e.target.value as 'mano_obra' | 'repuesto')}>
            <option value="mano_obra">Mano de obra</option>
            <option value="repuesto">Repuesto</option>
          </select>
        </Field>
        <Field label="Descripción" wide><input className="input" value={description} onChange={(e) => setDescription(e.target.value)} required maxLength={200} /></Field>
        <Field label="Cantidad"><input className="input" type="number" min="0.01" step="0.01" value={quantity} onChange={(e) => setQuantity(e.target.value)} required /></Field>
        <Field label="Precio unitario" hint={`Importe: ${fmtMoney(total)}`}><input className="input" type="number" min="0" step="0.01" value={price} onChange={(e) => setPrice(e.target.value)} required /></Field>
        <div className="modal-actions field-wide">
          <button type="button" className="btn" onClick={onClose}>Cancelar</button>
          <button className="btn btn-primary" disabled={busy}>{busy ? 'Guardando…' : 'Guardar'}</button>
        </div>
      </form>
    </Modal>
  )
}
