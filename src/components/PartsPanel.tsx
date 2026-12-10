import { useState } from 'react'
import { Empty, ErrorBox, Field, Modal, Spinner } from './ui'
import { useLoad } from '../hooks/useLoad'
import { useUI } from '../hooks/useUI'
import {
  addMyPart, addPart, addPartQuantity, deletePart, listMyParts, listPartsByItem, listPartsByOrder, updateMyPart, updatePart,
} from '../services/orders'
import { fmtMoney, numOrNull } from '../lib/format'
import { errMsg } from '../lib/errors'
import type { Part, Role, WorkItem } from '../types'

interface Props {
  /** 'staff': administrador / jefe de taller (ven y editan precios). 'mine': quien ejecuta el trabajo (solo descripción y cantidad). */
  mode: 'staff' | 'mine'
  orderId?: string
  itemId?: string
  items?: WorkItem[]
  role: Role
  userId: string
  readOnly?: boolean
  onChange?: () => void
}

export function PartsPanel({ mode, orderId, itemId, items, role, userId, readOnly, onChange }: Props) {
  const ui = useUI()
  const staff = mode === 'staff'
  const { data, loading, error, reload } = useLoad(
    () => (staff ? (itemId ? listPartsByItem(itemId) : listPartsByOrder(orderId as string)) : listMyParts(itemId as string)),
    [mode, orderId, itemId],
  )
  const [editing, setEditing] = useState<Part | 'new' | null>(null)
  const [adding, setAdding] = useState<Part | null>(null)
  const total = (data ?? []).reduce((s, p) => s + Number(p.amount), 0)
  const changed = () => { void reload(); onChange?.() }

  const remove = async (p: Part) => {
    if (!(await ui.confirm(`¿Eliminar el repuesto "${p.description}"?`, { danger: true, confirmLabel: 'Eliminar' }))) return
    try { await deletePart(p.id); ui.success('Repuesto eliminado'); changed() } catch (e) { ui.error(errMsg(e)) }
  }

  const cols = (staff ? 7 : 5) - (itemId && staff ? 1 : 0)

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
                <th>Descripción</th>{staff && !itemId && <th>Trabajo</th>}<th className="num">Cantidad</th>
                {staff && <><th className="num">P. unitario</th><th className="num">Importe</th></>}
                <th>Anotó</th><th />
              </tr>
            </thead>
            <tbody>
              {data.map((p) => {
                const mine = p.technician_id === userId
                const canTouch = !readOnly && (staff || mine)
                return (
                  <tr key={p.id}>
                    <td>{p.description}</td>
                    {staff && !itemId && <td className="small">{p.item?.description ?? '—'}</td>}
                    <td className="num"><strong>{p.quantity}</strong></td>
                    {staff && <><td className="num">{p.unit_price === null ? '—' : fmtMoney(p.unit_price)}</td><td className="num">{fmtMoney(p.amount)}</td></>}
                    <td>{p.technician?.full_name ?? (mine ? 'Yo' : '—')}</td>
                    <td className="row-actions">
                      {canTouch && <button className="btn btn-sm" onClick={() => setAdding(p)}>Añadir cantidad</button>}
                      {canTouch && <button className="btn btn-sm" onClick={() => setEditing(p)}>Editar</button>}
                      {!readOnly && role === 'admin' && staff && <button className="btn btn-sm btn-danger-ghost" onClick={() => void remove(p)}>Eliminar</button>}
                    </td>
                  </tr>
                )
              })}
            </tbody>
            {staff && (
              <tfoot>
                <tr><td colSpan={cols - 3} className="num"><strong>Total repuestos</strong></td><td className="num" colSpan={2}><strong>{fmtMoney(total)}</strong></td><td colSpan={2} /></tr>
              </tfoot>
            )}
          </table>
        </div>
      )}
      {editing && (
        <PartModal
          staff={staff}
          part={editing === 'new' ? null : editing}
          fixedItemId={itemId}
          items={items}
          onClose={() => setEditing(null)}
          onDone={() => { setEditing(null); changed() }}
        />
      )}
      {adding && (
        <AddQuantityModal part={adding} onClose={() => setAdding(null)} onDone={() => { setAdding(null); changed() }} />
      )}
    </div>
  )
}

function AddQuantityModal({ part, onClose, onDone }: { part: Part; onClose: () => void; onDone: () => void }) {
  const ui = useUI()
  const [extra, setExtra] = useState('1')
  const [busy, setBusy] = useState(false)
  const n = Number(extra)
  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!(n > 0)) { ui.error('La cantidad a añadir debe ser mayor que cero.'); return }
    setBusy(true)
    try {
      const total = await addPartQuantity(part.id, n)
      ui.success(`Cantidad actualizada: ahora son ${total}`)
      onDone()
    } catch (err) { ui.error(errMsg(err)); setBusy(false) }
  }
  return (
    <Modal title="Añadir cantidad" onClose={onClose}>
      <form onSubmit={submit} className="form-grid">
        <p className="field-wide"><strong>{part.description}</strong><br />Cantidad registrada hasta ahora: <strong>{part.quantity}</strong></p>
        <Field label="Cantidad adicional utilizada" hint={n > 0 ? `Quedará en ${Number(part.quantity) + n}` : undefined}>
          <input className="input" type="number" min="0.01" step="0.01" value={extra} onChange={(e) => setExtra(e.target.value)} required autoFocus />
        </Field>
        <div className="modal-actions field-wide">
          <button type="button" className="btn" onClick={onClose}>Cancelar</button>
          <button className="btn btn-primary" disabled={busy}>{busy ? 'Guardando…' : 'Añadir'}</button>
        </div>
      </form>
    </Modal>
  )
}

function PartModal({ staff, part, fixedItemId, items, onClose, onDone }: {
  staff: boolean; part: Part | null; fixedItemId?: string; items?: WorkItem[]; onClose: () => void; onDone: () => void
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
      if (staff) {
        const input = { description: description.trim(), quantity: q, unit_price: numOrNull(price) }
        if (part) await updatePart(part.id, input)
        else await addPart(itemId, input)
      } else if (part) await updateMyPart(part.id, description, q)
      else await addMyPart(itemId, description, q)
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
        <Field label="Cantidad utilizada">
          <input className="input" type="number" min="0.01" step="0.01" value={quantity} onChange={(e) => setQuantity(e.target.value)} required />
        </Field>
        {staff && (
          <Field label="Precio unitario (opcional)">
            <input className="input" type="number" min="0" step="0.01" value={price} onChange={(e) => setPrice(e.target.value)} />
          </Field>
        )}
        <div className="modal-actions field-wide">
          <button type="button" className="btn" onClick={onClose}>Cancelar</button>
          <button className="btn btn-primary" disabled={busy}>{busy ? 'Guardando…' : 'Guardar'}</button>
        </div>
      </form>
    </Modal>
  )
}
