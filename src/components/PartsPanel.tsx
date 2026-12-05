import { useState } from 'react'
import { Empty, ErrorBox, Field, Modal, Spinner } from './ui'
import { useLoad } from '../hooks/useLoad'
import { useUI } from '../hooks/useUI'
import { addPart, deletePart, listPartsByItem, listPartsByOrder, updatePart } from '../services/orders'
import { fmtMoney, numOrNull } from '../lib/format'
import { errMsg } from '../lib/errors'
import type { Part, Role, WorkItem } from '../types'

interface Props {
  orderId?: string
  itemId?: string
  items?: WorkItem[]
  role: Role
  userId: string
  readOnly?: boolean
}

export function PartsPanel({ orderId, itemId, items, role, userId, readOnly }: Props) {
  const ui = useUI()
  const { data, loading, error, reload } = useLoad(
    () => (itemId ? listPartsByItem(itemId) : listPartsByOrder(orderId as string)),
    [orderId, itemId],
  )
  const [editing, setEditing] = useState<Part | 'new' | null>(null)
  const isStaff = role === 'admin' || role === 'jefe_taller'
  const total = (data ?? []).reduce((s, p) => s + Number(p.amount), 0)

  const remove = async (p: Part) => {
    if (!(await ui.confirm(`¿Eliminar el repuesto "${p.description}"?`, { danger: true, confirmLabel: 'Eliminar' }))) return
    try { await deletePart(p.id); ui.success('Repuesto eliminado'); void reload() } catch (e) { ui.error(errMsg(e)) }
  }

  return (
    <div>
      {!readOnly && (
        <div className="toolbar">
          <button className="btn btn-primary btn-sm" onClick={() => setEditing('new')}>Registrar repuesto</button>
        </div>
      )}
      {loading && !data ? <Spinner /> : error ? <ErrorBox text={error} onRetry={() => void reload()} /> : !data || data.length === 0 ? (
        <Empty text="Todavía no se registraron repuestos." />
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Descripción</th>{!itemId && <th>Trabajo</th>}<th className="num">Cantidad</th>
                <th className="num">P. unitario</th><th className="num">Importe</th><th>Técnico</th><th />
              </tr>
            </thead>
            <tbody>
              {data.map((p) => {
                const mine = p.technician_id === userId
                return (
                  <tr key={p.id}>
                    <td>{p.description}</td>
                    {!itemId && <td className="small">{p.item?.description ?? '—'}</td>}
                    <td className="num">{p.quantity}</td>
                    <td className="num">{p.unit_price === null ? '—' : fmtMoney(p.unit_price)}</td>
                    <td className="num">{fmtMoney(p.amount)}</td>
                    <td>{p.technician?.full_name ?? (mine ? 'Yo' : '—')}</td>
                    <td className="row-actions">
                      {!readOnly && (isStaff || mine) && <button className="btn btn-sm" onClick={() => setEditing(p)}>Editar</button>}
                      {!readOnly && role === 'admin' && <button className="btn btn-sm btn-danger-ghost" onClick={() => void remove(p)}>Eliminar</button>}
                    </td>
                  </tr>
                )
              })}
            </tbody>
            <tfoot>
              <tr><td colSpan={itemId ? 3 : 4} className="num"><strong>Total repuestos</strong></td><td className="num"><strong>{fmtMoney(total)}</strong></td><td colSpan={2} /></tr>
            </tfoot>
          </table>
        </div>
      )}
      {editing && (
        <PartModal
          part={editing === 'new' ? null : editing}
          fixedItemId={itemId}
          items={items}
          onClose={() => setEditing(null)}
          onDone={() => { setEditing(null); void reload() }}
        />
      )}
    </div>
  )
}

function PartModal({ part, fixedItemId, items, onClose, onDone }: {
  part: Part | null; fixedItemId?: string; items?: WorkItem[]; onClose: () => void; onDone: () => void
}) {
  const ui = useUI()
  const [itemId, setItemId] = useState(fixedItemId ?? part?.work_item_id ?? items?.[0]?.id ?? '')
  const [description, setDescription] = useState(part?.description ?? '')
  const [quantity, setQuantity] = useState(part ? String(part.quantity) : '1')
  const [price, setPrice] = useState(part?.unit_price === null || part?.unit_price === undefined ? '' : String(part.unit_price))
  const [busy, setBusy] = useState(false)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    const q = Number(quantity)
    if (!itemId) { ui.error('Selecciona el trabajo relacionado.'); return }
    if (!(q > 0)) { ui.error('La cantidad debe ser mayor que cero.'); return }
    setBusy(true)
    try {
      const input = { description: description.trim(), quantity: q, unit_price: numOrNull(price) }
      if (part) await updatePart(part.id, input)
      else await addPart(itemId, input)
      ui.success('Repuesto guardado')
      onDone()
    } catch (err) { ui.error(errMsg(err)); setBusy(false) }
  }

  return (
    <Modal title={part ? 'Editar repuesto' : 'Registrar repuesto'} onClose={onClose}>
      <form onSubmit={submit} className="form-grid">
        {!fixedItemId && !part && (
          <Field label="Trabajo relacionado" wide>
            <select className="input" value={itemId} onChange={(e) => setItemId(e.target.value)} required>
              {(items ?? []).map((i) => <option key={i.id} value={i.id}>{i.description}</option>)}
            </select>
          </Field>
        )}
        <Field label="Descripción del repuesto" wide>
          <input className="input" value={description} onChange={(e) => setDescription(e.target.value)} required maxLength={200} />
        </Field>
        <Field label="Cantidad">
          <input className="input" type="number" min="0.01" step="0.01" value={quantity} onChange={(e) => setQuantity(e.target.value)} required />
        </Field>
        <Field label="Precio unitario (opcional)">
          <input className="input" type="number" min="0" step="0.01" value={price} onChange={(e) => setPrice(e.target.value)} />
        </Field>
        <div className="modal-actions field-wide">
          <button type="button" className="btn" onClick={onClose}>Cancelar</button>
          <button className="btn btn-primary" disabled={busy}>{busy ? 'Guardando…' : 'Guardar'}</button>
        </div>
      </form>
    </Modal>
  )
}
