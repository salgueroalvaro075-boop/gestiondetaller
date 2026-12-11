import { useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Badge, Card, Empty, ErrorBox, Field, KV, Modal, PageHeader, Spinner } from '../components/ui'
import { PartsPanel } from '../components/PartsPanel'
import { DocumentsPanel } from '../components/DocumentsPanel'
import { PaymentModal } from '../components/PaymentModal'
import { useAuth } from '../hooks/useAuth'
import { useLoad } from '../hooks/useLoad'
import { useUI } from '../hooks/useUI'
import {
  assignTechnician, createItem, getOrder, getReport, listAssignable, listItems, listPartsByOrder,
  removeAssignment, returnForCorrection, saveReport, setOrderStatus, updateItem, updateOrder,
} from '../services/orders'
import { createQuote, listQuotesByOrder } from '../services/quotes'
import { getBalance, listPayments } from '../services/payments'
import { buildReportPdf } from '../lib/pdf'
import {
  ASSIGNMENT_STATUS, ITEM_STATUS, ORDER_STATUS, ORDER_STATUS_KEYS, PAYMENT_METHODS, PRIORITY_LABELS,
  PRIORITY_TONE, QUOTE_STATUS, ROLE_LABELS,
} from '../lib/constants'
import { emptyToNull, fmtDate, fmtDateTime, fmtMoney, fmtNum, numOrNull, orderLabel, quoteLabel } from '../lib/format'
import { errMsg } from '../lib/errors'
import type { OrderStatus, Part, Priority, WorkAssignment, WorkItem, WorkOrder } from '../types'

export default function OrderDetail() {
  const { id = '' } = useParams()
  const { profile } = useAuth()
  const role = profile!.role
  const isStaff = role === 'admin' || role === 'jefe_taller'
  const isAdmin = role === 'admin'
  const ui = useUI()

  const order = useLoad(() => getOrder(id), [id])
  const items = useLoad(() => listItems(id), [id])
  const quotes = useLoad(() => listQuotesByOrder(id), [id])
  const parts = useLoad(() => (isStaff ? listPartsByOrder(id) : Promise.resolve([] as Part[])), [id, isStaff])

  const [editOrder, setEditOrder] = useState(false)
  const [itemModal, setItemModal] = useState<WorkItem | 'new' | null>(null)
  const [assignFor, setAssignFor] = useState<{ item: WorkItem; replace?: WorkAssignment } | null>(null)
  const [newQuote, setNewQuote] = useState(false)

  const o = order.data
  const refreshAll = () => { void order.reload(); void items.reload() }

  if (order.loading && !o) return <Spinner />
  if (order.error || !o) return <ErrorBox text={order.error ?? 'No se encontró la orden.'} onRetry={() => void order.reload()} />

  const jobsTotal = (items.data ?? []).reduce((s, i) => s + Number(i.price ?? 0), 0)
  const partsTotal = (parts.data ?? []).reduce((s, p) => s + Number(p.amount), 0)
  const closed = o.status === 'finalizada' || o.status === 'entregada' || o.status === 'cancelada'
  const canEditOrder = isStaff || (role === 'recepcionista' && o.status === 'pendiente_planificacion')

  const changeStatus = async (s: OrderStatus) => {
    if (s === o.status) return
    const ok = await ui.confirm(
      `¿Cambiar el estado de la orden a "${ORDER_STATUS[s].label}"?`,
      { confirmLabel: 'Cambiar estado', danger: s === 'cancelada' },
    )
    if (!ok) { void order.reload(); return }
    try { await setOrderStatus(o.id, s); ui.success('Estado actualizado') } catch (e) { ui.error(errMsg(e)) }
    void order.reload()
  }

  return (
    <>
      <PageHeader
        title={`Orden ${orderLabel(o.order_number)}`}
        subtitle={`${o.client?.name ?? ''} · ${o.truck?.plate ?? ''}`}
        actions={<Link className="btn" to="/ordenes">Volver al listado</Link>}
      />

      <Card
        title="Datos de la orden"
        actions={canEditOrder && <button className="btn btn-sm" onClick={() => setEditOrder(true)}>Editar</button>}
      >
        <div className="status-row">
          <Badge tone={ORDER_STATUS[o.status].tone}>{ORDER_STATUS[o.status].label}</Badge>
          <Badge tone={PRIORITY_TONE[o.priority]}>Prioridad {PRIORITY_LABELS[o.priority].toLowerCase()}</Badge>
          {isStaff && (
            <label className="inline-field">
              <span>Cambiar estado</span>
              <select className="input input-sm" value={o.status} onChange={(e) => void changeStatus(e.target.value as OrderStatus)}>
                {ORDER_STATUS_KEYS.map((k) => <option key={k} value={k}>{ORDER_STATUS[k].label}</option>)}
              </select>
            </label>
          )}
        </div>
        <dl className="kv-grid">
          <KV label="Cliente">{o.client?.name ?? '—'}</KV>
          <KV label="Teléfono">{o.client?.phone ?? '—'}</KV>
          <KV label="Camión">{o.truck ? `${o.truck.plate} · ${o.truck.brand} ${o.truck.model}` : '—'}</KV>
          <KV label="Kilometraje de ingreso">{o.entry_mileage === null ? '—' : `${fmtNum(o.entry_mileage)} km`}</KV>
          <KV label="Fecha de ingreso">{fmtDate(o.entry_date)}</KV>
          <KV label="Entrega estimada">{fmtDate(o.estimated_delivery)}</KV>
          <KV label="Finalizada">{fmtDateTime(o.finished_at)}</KV>
          <KV label="Registrada por">{o.creator?.full_name ?? '—'}</KV>
        </dl>
        <h3 className="mini-title">Problema reportado</h3>
        <p className="pre">{o.reported_problem}</p>
        <h3 className="mini-title">Diagnóstico inicial</h3>
        <p className="pre">{o.initial_diagnosis || '—'}</p>
        {o.notes && (<><h3 className="mini-title">Observaciones</h3><p className="pre">{o.notes}</p></>)}
      </Card>

      <Card
        title="Trabajos"
        actions={isStaff && !closed && <button className="btn btn-primary btn-sm" onClick={() => setItemModal('new')}>Nuevo trabajo</button>}
      >
        {items.loading && !items.data ? <Spinner /> : items.error ? <ErrorBox text={items.error} onRetry={() => void items.reload()} /> :
          !items.data || items.data.length === 0 ? (
            <Empty text={isStaff ? 'Esta orden aún no tiene trabajos. Crea el primero con "Nuevo trabajo".' : 'Esta orden aún no tiene trabajos.'} />
          ) : (
            <div className="stack">
              {items.data.map((it) => (
                <ItemCard
                  key={it.id}
                  item={it}
                  isStaff={isStaff}
                  closed={closed}
                  onEdit={() => setItemModal(it)}
                  onAssign={() => setAssignFor({ item: it })}
                  onReplace={(a) => setAssignFor({ item: it, replace: a })}
                  onChanged={refreshAll}
                />
              ))}
            </div>
          )}
      </Card>

      {isStaff && (
        <Card title="Repuestos utilizados">
          <PartsPanel mode="staff" orderId={o.id} items={items.data ?? []} role={role} userId={profile!.id}
            readOnly={closed || (items.data ?? []).length === 0} onChange={() => void parts.reload()} />
        </Card>
      )}

      {isStaff && (
        <Card title="Resumen de costos">
          <div className="stats stats-sm">
            <div className="stat"><div className="stat-value">{fmtMoney(jobsTotal)}</div><div className="stat-label">Trabajos (mano de obra)</div></div>
            <div className="stat"><div className="stat-value">{fmtMoney(partsTotal)}</div><div className="stat-label">Repuestos</div></div>
            <div className="stat stat-amber"><div className="stat-value">{fmtMoney(jobsTotal + partsTotal)}</div><div className="stat-label">Total de la orden</div></div>
          </div>
          <p className="muted small">El precio de cada trabajo se define al crearlo o editarlo; el de los repuestos, en la tabla de repuestos. Los técnicos no ven precios.</p>
        </Card>
      )}

      <Card
        title="Cotizaciones"
        actions={!closed && <button className="btn btn-primary btn-sm" onClick={() => setNewQuote(true)}>Nueva cotización</button>}
      >
        {quotes.loading && !quotes.data ? <Spinner /> : !quotes.data || quotes.data.length === 0 ? <Empty text="Sin cotizaciones para esta orden." /> : (
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th>Cotización</th><th>Fecha</th><th>Estado</th><th className="num">Total</th><th /></tr></thead>
              <tbody>
                {quotes.data.map((q) => (
                  <tr key={q.id}>
                    <td><strong>{quoteLabel(q.quote_number)}</strong></td>
                    <td>{fmtDate(q.created_at)}</td>
                    <td><Badge tone={QUOTE_STATUS[q.status].tone}>{QUOTE_STATUS[q.status].label}</Badge></td>
                    <td className="num">{fmtMoney(q.total)}</td>
                    <td className="row-actions"><Link className="btn btn-sm" to={`/cotizaciones/${q.id}`}>Abrir</Link></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {isAdmin && <PaymentsSection orderId={o.id} orderNumber={o.order_number} />}

      <Card title="Documentos de la orden">
        <DocumentsPanel scope={{ orderId: o.id }} canUpload canDelete={isStaff} defaultType="orden" />
      </Card>

      {isStaff && <ReportSection order={o} items={items.data ?? []} />}

      {editOrder && (
        <EditOrderModal order={o} canEditAll={isStaff} onClose={() => setEditOrder(false)} onDone={() => { setEditOrder(false); void order.reload() }} />
      )}
      {itemModal === 'new' && (
        <NewJobsModal
          orderId={o.id}
          onClose={() => setItemModal(null)}
          onChanged={refreshAll}
          onDone={() => { setItemModal(null); refreshAll() }}
        />
      )}
      {itemModal && itemModal !== 'new' && (
        <ItemModal
          item={itemModal}
          onClose={() => setItemModal(null)}
          onDone={() => { setItemModal(null); refreshAll() }}
        />
      )}
      {assignFor && (
        <AssignModal
          item={assignFor.item}
          replace={assignFor.replace}
          onClose={() => setAssignFor(null)}
          onDone={() => { setAssignFor(null); refreshAll() }}
        />
      )}
      {newQuote && <NewQuoteModal orderId={o.id} onClose={() => setNewQuote(false)} />}
    </>
  )
}

// ---------------------------------------------------------------- Trabajos
function ItemCard({ item, isStaff, closed, onEdit, onAssign, onReplace, onChanged }: {
  item: WorkItem; isStaff: boolean; closed: boolean
  onEdit: () => void; onAssign: () => void; onReplace: (a: WorkAssignment) => void; onChanged: () => void
}) {
  const ui = useUI()
  const active = (item.assignments ?? []).filter((a) => a.is_active)
  const history = (item.assignments ?? []).filter((a) => !a.is_active)
  const canReturn = isStaff && !closed && active.length > 0 && item.status !== 'rechazado' && item.status !== 'asignado'

  const remove = async (a: WorkAssignment) => {
    const ok = await ui.confirm(
      `¿Retirar a ${a.technician?.full_name ?? 'este técnico'} de este trabajo? Perderá el acceso y la asignación quedará en el historial.`,
      { confirmLabel: 'Retirar', danger: true },
    )
    if (!ok) return
    try { await removeAssignment(a.id); ui.success('Técnico retirado'); onChanged() } catch (e) { ui.error(errMsg(e)) }
  }
  const giveBack = async () => {
    const ok = await ui.confirm('¿Devolver este trabajo a los técnicos para corrección?', { confirmLabel: 'Devolver' })
    if (!ok) return
    try { await returnForCorrection(item.id); ui.success('Trabajo devuelto para corrección'); onChanged() } catch (e) { ui.error(errMsg(e)) }
  }

  return (
    <div className={`item prio-${item.priority}`}>
      <div className="item-top">
        <div>
          <strong className="item-title">{item.description}</strong>
          <div className="job-meta">
            <Badge tone={ITEM_STATUS[item.status].tone}>{ITEM_STATUS[item.status].label}</Badge>
            <Badge tone={PRIORITY_TONE[item.priority]}>Prioridad {PRIORITY_LABELS[item.priority].toLowerCase()}</Badge>
            {item.price !== null && <span><strong>Precio del trabajo: {fmtMoney(item.price)}</strong></span>}
            {item.finished_at && <span>Finalizado: {fmtDateTime(item.finished_at)}</span>}
          </div>
        </div>
        {isStaff && (
          <div className="row-actions">
            {!closed && <button className="btn btn-sm btn-primary" onClick={onAssign}>Asignar técnico</button>}
            <button className="btn btn-sm" onClick={onEdit}>Editar</button>
            {canReturn && <button className="btn btn-sm btn-danger-ghost" onClick={() => void giveBack()}>Devolver para corrección</button>}
          </div>
        )}
      </div>
      {item.notes && <p className="muted pre"><strong>Observaciones:</strong> {item.notes}</p>}
      {item.result && <p className="pre"><strong>Resultado final:</strong> {item.result}</p>}

      {isStaff && (
        <div className="assign-list">
          {active.length === 0 ? <p className="muted small">Sin técnicos asignados.</p> : active.map((a) => (
            <div key={a.id} className="assign">
              <div>
                <strong>{a.technician?.full_name ?? '—'}</strong>
                {a.technician?.specialty && <span className="muted small"> · {a.technician.specialty}</span>}
                <div className="job-meta">
                  <Badge tone={ASSIGNMENT_STATUS[a.status].tone}>{ASSIGNMENT_STATUS[a.status].label}</Badge>
                  <span>Asignado: {fmtDate(a.assigned_at)}</span>
                  {a.started_at && <span>Inicio: {fmtDateTime(a.started_at)}</span>}
                  {a.finished_at && <span>Fin: {fmtDateTime(a.finished_at)}</span>}
                </div>
                {a.technician_notes && <p className="small pre"><strong>Observaciones del técnico:</strong> {a.technician_notes}</p>}
                {a.result && <p className="small pre"><strong>Resultado:</strong> {a.result}</p>}
              </div>
              {!closed && (
                <div className="row-actions">
                  <button className="btn btn-sm" onClick={() => onReplace(a)}>Reasignar</button>
                  <button className="btn btn-sm btn-danger-ghost" onClick={() => void remove(a)}>Retirar</button>
                </div>
              )}
            </div>
          ))}
          {history.length > 0 && (
            <details className="history">
              <summary>Historial de asignaciones anteriores ({history.length})</summary>
              {history.map((a) => (
                <div key={a.id} className="assign assign-old">
                  <span><strong>{a.technician?.full_name ?? '—'}</strong> · {ASSIGNMENT_STATUS[a.status].label} · retirado el {fmtDate(a.removed_at)}</span>
                  {a.result && <span className="small pre">Resultado: {a.result}</span>}
                </div>
              ))}
            </details>
          )}
        </div>
      )}
    </div>
  )
}

function ItemModal({ item, onClose, onDone }: { item: WorkItem; onClose: () => void; onDone: () => void }) {
  const ui = useUI()
  const [f, setF] = useState({
    description: item.description, priority: item.priority as Priority, notes: item.notes ?? '', result: item.result ?? '',
    price: item.price !== null && item.price !== undefined ? String(item.price) : '',
  })
  const [busy, setBusy] = useState(false)
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value })

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true)
    try {
      await updateItem(item.id, {
        description: f.description.trim(), priority: f.priority, price: numOrNull(f.price),
        notes: emptyToNull(f.notes), result: emptyToNull(f.result),
      })
      ui.success('Trabajo actualizado')
      onDone()
    } catch (err) { ui.error(errMsg(err)); setBusy(false) }
  }

  return (
    <Modal title="Editar trabajo" onClose={onClose}>
      <form onSubmit={submit} className="form-grid">
        <Field label="Descripción del trabajo" wide><textarea className="input" rows={3} value={f.description} onChange={set('description')} required /></Field>
        <Field label="Prioridad">
          <select className="input" value={f.priority} onChange={set('priority')}>
            {(Object.keys(PRIORITY_LABELS) as Priority[]).map((p) => <option key={p} value={p}>{PRIORITY_LABELS[p]}</option>)}
          </select>
        </Field>
        <Field label="Precio del trabajo (mano de obra)" hint="Aparte del precio de los repuestos. Los técnicos no lo ven.">
          <input className="input" type="number" min="0" step="0.01" value={f.price} onChange={set('price')} />
        </Field>
        <Field label="Observaciones" wide><textarea className="input" rows={2} value={f.notes} onChange={set('notes')} /></Field>
        <Field label="Resultado final del trabajo" wide><textarea className="input" rows={2} value={f.result} onChange={set('result')} /></Field>
        <div className="modal-actions field-wide">
          <button type="button" className="btn" onClick={onClose}>Cancelar</button>
          <button className="btn btn-primary" disabled={busy}>{busy ? 'Guardando…' : 'Guardar'}</button>
        </div>
      </form>
    </Modal>
  )
}

interface JobRow { key: number; description: string; priority: Priority; price: string; people: string[] }

function NewJobsModal({ orderId, onClose, onChanged, onDone }: { orderId: string; onClose: () => void; onChanged: () => void; onDone: () => void }) {
  const ui = useUI()
  const people = useLoad(listAssignable, [])
  const nextKey = useRef(2)
  const [rows, setRows] = useState<JobRow[]>([{ key: 1, description: '', priority: 'media', price: '', people: [] }])
  const [notes, setNotes] = useState('')
  const [pickFor, setPickFor] = useState<number | null>(null)
  const [busy, setBusy] = useState(false)

  const patch = (key: number, p: Partial<JobRow>) => setRows((r) => r.map((x) => (x.key === key ? { ...x, ...p } : x)))
  const addRow = () => setRows((r) => [...r, { key: nextKey.current++, description: '', priority: 'media', price: '', people: [] }])
  const removeRow = (key: number) => setRows((r) => (r.length > 1 ? r.filter((x) => x.key !== key) : r))
  const nameOf = (id: string) => (people.data ?? []).find((p) => p.id === id)?.full_name ?? '—'

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    const filled = rows.filter((r) => r.description.trim())
    if (filled.length === 0) { ui.error('Escribe la descripción de al menos un trabajo.'); return }
    setBusy(true)
    const failed: JobRow[] = []
    const assignProblems: string[] = []
    let saved = 0
    let firstError = ''
    for (const r of filled) {
      try {
        const id = await createItem(orderId, {
          description: r.description.trim(), priority: r.priority, price: numOrNull(r.price), notes: emptyToNull(notes),
        })
        saved++
        for (const pid of r.people) {
          try { await assignTechnician(id, pid) } catch (err) { assignProblems.push(`${nameOf(pid)}: ${errMsg(err)}`) }
        }
      } catch (err) {
        failed.push(r)
        if (!firstError) firstError = errMsg(err)
      }
    }
    setBusy(false)
    if (failed.length > 0) {
      setRows(failed)
      onChanged()
      ui.error(`Se guardaron ${saved} de ${filled.length} trabajos. Pendientes en pantalla. Motivo: ${firstError}`)
      return
    }
    if (assignProblems.length > 0) ui.error(`Trabajos guardados, pero hubo problemas al asignar: ${assignProblems.join(' · ')}`)
    else ui.success(saved === 1 ? 'Trabajo creado' : `${saved} trabajos creados`)
    onDone()
  }

  return (
    <Modal title="Nuevo trabajo" onClose={onClose} wide>
      <form onSubmit={submit}>
        {rows.map((r, idx) => (
          <div key={r.key} className="job-row">
            <Field label={rows.length > 1 ? `Descripción del trabajo ${idx + 1}` : 'Descripción del trabajo'}>
              <textarea className="input" rows={4} value={r.description} onChange={(e) => patch(r.key, { description: e.target.value })} />
            </Field>
            <Field label="Prioridad">
              <select className="input" value={r.priority} onChange={(e) => patch(r.key, { priority: e.target.value as Priority })}>
                {(Object.keys(PRIORITY_LABELS) as Priority[]).map((p) => <option key={p} value={p}>{PRIORITY_LABELS[p]}</option>)}
              </select>
            </Field>
            <Field label="Precio del trabajo (mano de obra)">
              <input className="input" type="number" min="0" step="0.01" value={r.price} onChange={(e) => patch(r.key, { price: e.target.value })} />
            </Field>
            <div className="jr-assign">
              <button type="button" className="btn btn-primary btn-sm" onClick={() => setPickFor(r.key)}>
                {r.people.length ? 'Cambiar técnico' : 'Asignar técnico'}
              </button>
              {r.people.length > 0 && (
                <div className="chips">{r.people.map((id) => <span key={id} className="chip">{nameOf(id)}</span>)}</div>
              )}
              {rows.length > 1 && <button type="button" className="btn btn-sm btn-danger-ghost" onClick={() => removeRow(r.key)}>Quitar este trabajo</button>}
            </div>
          </div>
        ))}

        <button type="button" className="btn btn-primary btn-plus" onClick={addRow} aria-label="Agregar otro trabajo" title="Agregar otro trabajo">+</button>

        <Field label="Observaciones (se aplican a los trabajos que crees ahora)" wide>
          <textarea className="input" rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} />
        </Field>
        <div className="modal-actions">
          <button type="button" className="btn" onClick={onClose}>Cancelar</button>
          <button className="btn btn-primary" disabled={busy}>{busy ? 'Guardando…' : 'Guardar'}</button>
        </div>
      </form>

      {pickFor !== null && (
        <PeoplePicker
          people={people.data ?? []}
          loading={people.loading}
          selected={rows.find((x) => x.key === pickFor)?.people ?? []}
          onClose={() => setPickFor(null)}
          onConfirm={(ids) => { patch(pickFor, { people: ids }); setPickFor(null) }}
        />
      )}
    </Modal>
  )
}

function PeoplePicker({ people, loading, selected, onClose, onConfirm }: {
  people: { id: string; full_name: string; role: keyof typeof ROLE_LABELS; specialty: string | null; pending: number }[]
  loading: boolean; selected: string[]; onClose: () => void; onConfirm: (ids: string[]) => void
}) {
  const [picked, setPicked] = useState<Set<string>>(new Set(selected))
  const toggle = (id: string) => {
    const n = new Set(picked)
    if (n.has(id)) n.delete(id); else n.add(id)
    setPicked(n)
  }
  return (
    <Modal title="Asignar técnico" onClose={onClose}>
      {loading ? <Spinner /> : people.length === 0 ? <Empty text="No hay usuarios activos. El administrador puede crearlos en Usuarios." /> : (
        <div className="pick-list">
          {people.map((t) => (
            <label key={t.id} className="pick">
              <input type="checkbox" checked={picked.has(t.id)} onChange={() => toggle(t.id)} />
              <span>
                <strong>{t.full_name}</strong>
                <span className="muted small"> · {ROLE_LABELS[t.role]}{t.specialty ? ` · ${t.specialty}` : ''}</span>
              </span>
              <span className="muted small">{t.pending} {t.pending === 1 ? 'trabajo pendiente' : 'trabajos pendientes'}</span>
            </label>
          ))}
        </div>
      )}
      <p className="muted small">Puedes elegir uno o varios. La asignación se guarda al pulsar "Guardar" en el trabajo.</p>
      <div className="modal-actions">
        <button className="btn" onClick={onClose}>Cancelar</button>
        <button className="btn btn-primary" onClick={() => onConfirm([...picked])}>Aceptar</button>
      </div>
    </Modal>
  )
}

function AssignModal({ item, replace, onClose, onDone }: { item: WorkItem; replace?: WorkAssignment; onClose: () => void; onDone: () => void }) {
  const ui = useUI()
  const { data, loading, error } = useLoad(listAssignable, [])
  const [picked, setPicked] = useState<Set<string>>(new Set())
  const [busy, setBusy] = useState(false)
  const already = new Set((item.assignments ?? []).filter((a) => a.is_active).map((a) => a.technician_id))

  const toggle = (id: string) => {
    const n = new Set(replace ? [] : picked)
    if (picked.has(id)) n.delete(id); else n.add(id)
    setPicked(n)
  }

  const submit = async () => {
    if (picked.size === 0) { ui.error('Selecciona al menos un técnico.'); return }
    setBusy(true)
    try {
      if (replace) await removeAssignment(replace.id)
      for (const tid of picked) await assignTechnician(item.id, tid)
      ui.success(replace ? 'Técnico reasignado' : 'Técnicos asignados')
      onDone()
    } catch (e) { ui.error(errMsg(e)); setBusy(false) }
  }

  return (
    <Modal title={replace ? `Reasignar trabajo (reemplaza a ${replace.technician?.full_name ?? 'técnico'})` : 'Asignar personal al trabajo'} onClose={onClose}>
      <p className="muted pre">{item.description}</p>
      {loading ? <Spinner /> : error ? <ErrorBox text={error} /> : !data || data.length === 0 ? (
        <Empty text="No hay usuarios activos. El administrador puede crearlos en Usuarios." />
      ) : (
        <div className="pick-list">
          {[...data].sort((a, b) => a.pending - b.pending).map((t) => {
            const disabled = already.has(t.id)
            return (
              <label key={t.id} className={`pick ${disabled ? 'pick-disabled' : ''}`}>
                <input type={replace ? 'radio' : 'checkbox'} name="tech" disabled={disabled} checked={picked.has(t.id)} onChange={() => toggle(t.id)} />
                <span>
                  <strong>{t.full_name}</strong>
                  <span className="muted small"> · {ROLE_LABELS[t.role]}{t.specialty ? ` · ${t.specialty}` : ''}</span>
                  {disabled && <span className="muted small"> (ya asignado)</span>}
                </span>
                <span className="muted small">{t.pending} {t.pending === 1 ? 'trabajo pendiente' : 'trabajos pendientes'}</span>
              </label>
            )
          })}
        </div>
      )}
      <div className="modal-actions">
        <button className="btn" onClick={onClose}>Cancelar</button>
        <button className="btn btn-primary" onClick={() => void submit()} disabled={busy || picked.size === 0}>{busy ? 'Guardando…' : replace ? 'Reasignar' : 'Asignar'}</button>
      </div>
    </Modal>
  )
}

// ---------------------------------------------------------------- Orden
function EditOrderModal({ order, canEditAll, onClose, onDone }: { order: WorkOrder; canEditAll: boolean; onClose: () => void; onDone: () => void }) {
  const ui = useUI()
  const [f, setF] = useState({
    entry_mileage: order.entry_mileage === null ? '' : String(order.entry_mileage), reported_problem: order.reported_problem,
    initial_diagnosis: order.initial_diagnosis ?? '', priority: order.priority, estimated_delivery: order.estimated_delivery ?? '', notes: order.notes ?? '',
  })
  const [busy, setBusy] = useState(false)
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value })

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true)
    try {
      await updateOrder(order.id, {
        entry_mileage: numOrNull(f.entry_mileage), reported_problem: f.reported_problem.trim(),
        initial_diagnosis: emptyToNull(f.initial_diagnosis), priority: f.priority as Priority,
        estimated_delivery: emptyToNull(f.estimated_delivery), notes: emptyToNull(f.notes),
      })
      ui.success('Orden actualizada')
      onDone()
    } catch (err) { ui.error(errMsg(err)); setBusy(false) }
  }

  return (
    <Modal title="Editar orden" onClose={onClose}>
      <form onSubmit={submit} className="form-grid">
        <Field label="Kilometraje de ingreso"><input className="input" type="number" min="0" value={f.entry_mileage} onChange={set('entry_mileage')} /></Field>
        <Field label="Prioridad">
          <select className="input" value={f.priority} onChange={set('priority')}>
            {(Object.keys(PRIORITY_LABELS) as Priority[]).map((p) => <option key={p} value={p}>{PRIORITY_LABELS[p]}</option>)}
          </select>
        </Field>
        <Field label="Problema reportado" wide><textarea className="input" rows={3} value={f.reported_problem} onChange={set('reported_problem')} required /></Field>
        <Field label="Diagnóstico inicial" wide><textarea className="input" rows={2} value={f.initial_diagnosis} onChange={set('initial_diagnosis')} /></Field>
        <Field label="Fecha estimada de entrega"><input className="input" type="date" value={f.estimated_delivery} onChange={set('estimated_delivery')} /></Field>
        <Field label="Observaciones" wide><textarea className="input" rows={2} value={f.notes} onChange={set('notes')} /></Field>
        {!canEditAll && <p className="muted small field-wide">Como recepcionista puedes editar la orden mientras esté pendiente de planificación.</p>}
        <div className="modal-actions field-wide">
          <button type="button" className="btn" onClick={onClose}>Cancelar</button>
          <button className="btn btn-primary" disabled={busy}>{busy ? 'Guardando…' : 'Guardar'}</button>
        </div>
      </form>
    </Modal>
  )
}

function NewQuoteModal({ orderId, onClose }: { orderId: string; onClose: () => void }) {
  const ui = useUI()
  const nav = useNavigate()
  const [notes, setNotes] = useState('')
  const [busy, setBusy] = useState(false)
  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true)
    try {
      const q = await createQuote(orderId, emptyToNull(notes))
      ui.success('Cotización creada: agrega las líneas de mano de obra y repuestos')
      nav(`/cotizaciones/${q.id}`)
    } catch (err) { ui.error(errMsg(err)); setBusy(false) }
  }
  return (
    <Modal title="Nueva cotización" onClose={onClose}>
      <form onSubmit={submit} className="form-grid">
        <Field label="Observaciones (opcional)" wide><textarea className="input" rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} /></Field>
        <div className="modal-actions field-wide">
          <button type="button" className="btn" onClick={onClose}>Cancelar</button>
          <button className="btn btn-primary" disabled={busy}>{busy ? 'Creando…' : 'Crear cotización'}</button>
        </div>
      </form>
    </Modal>
  )
}

// ---------------------------------------------------------------- Pagos (admin)
function PaymentsSection({ orderId, orderNumber }: { orderId: string; orderNumber: number }) {
  const balance = useLoad(() => getBalance(orderId), [orderId])
  const pays = useLoad(() => listPayments(orderId), [orderId])
  const [open, setOpen] = useState(false)
  const b = balance.data
  return (
    <Card title="Cobros y pagos" actions={<button className="btn btn-primary btn-sm" onClick={() => setOpen(true)}>Registrar pago</button>}>
      <div className="stats stats-sm">
        <div className="stat"><div className="stat-value">{fmtMoney(b?.approved_total ?? 0)}</div><div className="stat-label">Total aprobado</div></div>
        <div className="stat stat-green"><div className="stat-value">{fmtMoney(b?.paid_total ?? 0)}</div><div className="stat-label">Pagado</div></div>
        <div className="stat stat-red"><div className="stat-value">{fmtMoney(b?.balance ?? 0)}</div><div className="stat-label">Saldo pendiente</div></div>
      </div>
      {b && b.approved_total === 0 && <p className="muted small">El saldo se calcula sobre las cotizaciones aprobadas de la orden.</p>}
      {pays.loading && !pays.data ? <Spinner /> : !pays.data || pays.data.length === 0 ? <Empty text="Sin pagos registrados." /> : (
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Fecha</th><th className="num">Importe</th><th>Método</th><th>Referencia</th><th>Registró</th></tr></thead>
            <tbody>
              {pays.data.map((p) => (
                <tr key={p.id}><td>{fmtDate(p.payment_date)}</td><td className="num">{fmtMoney(p.amount)}</td><td>{PAYMENT_METHODS[p.method]}</td><td>{p.reference ?? '—'}</td><td>{p.creator?.full_name ?? '—'}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {open && (
        <PaymentModal
          orders={[{ id: orderId, label: orderLabel(orderNumber), balance: b?.balance }]}
          defaultOrderId={orderId}
          onClose={() => setOpen(false)}
          onDone={() => { setOpen(false); void balance.reload(); void pays.reload() }}
        />
      )}
    </Card>
  )
}

// ---------------------------------------------------------------- Informe PDF
function ReportSection({ order, items }: { order: WorkOrder; items: WorkItem[] }) {
  const ui = useUI()
  const report = useLoad(() => getReport(order.id), [order.id])
  const [f, setF] = useState<{ diagnosis_performed: string; final_observations: string; recommendations: string; completed_date: string } | null>(null)
  const [busy, setBusy] = useState(false)

  const form = useMemo(() => {
    if (f) return f
    const r = report.data
    return {
      diagnosis_performed: r?.diagnosis_performed ?? order.initial_diagnosis ?? '',
      final_observations: r?.final_observations ?? '',
      recommendations: r?.recommendations ?? '',
      completed_date: r?.completed_date ?? (order.finished_at ? order.finished_at.slice(0, 10) : ''),
    }
  }, [f, report.data, order])

  if (report.loading && !report.data && !f) return <Card title="Informe de reparación"><Spinner /></Card>

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF({ ...form, [k]: e.target.value })

  const run = async (mode: 'view' | 'download') => {
    const win = mode === 'view' ? window.open('', '_blank') : null
    setBusy(true)
    try {
      await saveReport(order.id, {
        diagnosis_performed: emptyToNull(form.diagnosis_performed), final_observations: emptyToNull(form.final_observations),
        recommendations: emptyToNull(form.recommendations), completed_date: emptyToNull(form.completed_date),
      })
      const parts = await listPartsByOrder(order.id)
      const techs = new Set<string>()
      const pdfItems = items.map((it) => {
        const names = new Set<string>()
        for (const a of it.assignments ?? []) {
          if (a.is_active || a.started_at) { const n = a.technician?.full_name; if (n) { names.add(n); techs.add(n) } }
        }
        return { description: it.description, specialty: it.specialty, status: it.status, result: it.result, price: it.price === null ? null : Number(it.price), technicians: [...names] }
      })
      const doc = buildReportPdf({
        orderNumber: order.order_number,
        entryDate: order.entry_date,
        finishedDate: emptyToNull(form.completed_date) ?? (order.finished_at ? order.finished_at.slice(0, 10) : null),
        client: { name: order.client?.name ?? '—', phone: order.client?.phone ?? null },
        truck: {
          plate: order.truck?.plate ?? '—', brand: order.truck?.brand ?? '', model: order.truck?.model ?? '',
          year: order.truck?.year ?? null, truck_type: order.truck?.truck_type ?? null,
        },
        entryMileage: order.entry_mileage,
        reportedProblem: order.reported_problem,
        diagnosisPerformed: emptyToNull(form.diagnosis_performed),
        items: pdfItems,
        parts: parts.map((p) => ({ description: p.description, quantity: Number(p.quantity), unit_price: p.unit_price === null ? null : Number(p.unit_price), amount: Number(p.amount), item: p.item?.description ?? '—' })),
        technicians: [...techs],
        finalObservations: emptyToNull(form.final_observations),
        recommendations: emptyToNull(form.recommendations),
      })
      const name = `Informe-${orderLabel(order.order_number)}.pdf`
      if (mode === 'download') doc.save(name)
      else {
        const url = doc.output('bloburl') as unknown as string
        if (win) win.location.href = url
        else window.open(url, '_blank')
      }
      ui.success('Informe guardado y generado')
      void report.reload()
    } catch (e) {
      win?.close()
      ui.error(errMsg(e))
    } finally { setBusy(false) }
  }

  return (
    <Card title="Informe de reparación">
      <p className="muted small">Se guarda asociado a esta orden. Desde el visor del PDF puedes imprimirlo o guardarlo.</p>
      <div className="form-grid">
        <Field label="Diagnóstico realizado" wide><textarea className="input" rows={3} value={form.diagnosis_performed} onChange={set('diagnosis_performed')} /></Field>
        <Field label="Observaciones finales" wide><textarea className="input" rows={3} value={form.final_observations} onChange={set('final_observations')} /></Field>
        <Field label="Recomendaciones" wide><textarea className="input" rows={3} value={form.recommendations} onChange={set('recommendations')} /></Field>
        <Field label="Fecha de finalización"><input className="input" type="date" value={form.completed_date} onChange={set('completed_date')} /></Field>
      </div>
      <div className="modal-actions">
        <button className="btn" disabled={busy} onClick={() => void run('download')}>Descargar PDF</button>
        <button className="btn btn-primary" disabled={busy} onClick={() => void run('view')}>{busy ? 'Generando…' : 'Ver / imprimir PDF'}</button>
      </div>
    </Card>
  )
}
