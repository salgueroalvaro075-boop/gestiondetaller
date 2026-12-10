import { useMemo, useState } from 'react'
import { Badge, Card, Empty, ErrorBox, Field, Modal, PageHeader, Spinner } from '../components/ui'
import { PartsPanel } from '../components/PartsPanel'
import { DocumentsPanel } from '../components/DocumentsPanel'
import { useAuth } from '../hooks/useAuth'
import { useLoad } from '../hooks/useLoad'
import { useUI } from '../hooks/useUI'
import { listMyAssignments, updateMyAssignment } from '../services/orders'
import { ASSIGNMENT_STATUS, ITEM_STATUS, PRIORITY_LABELS, PRIORITY_TONE } from '../lib/constants'
import { emptyToNull, fmtDate, fmtDateTime, orderLabel } from '../lib/format'
import { errMsg } from '../lib/errors'
import type { AssignmentStatus, MyAssignment } from '../types'

const PRIO_ORDER = { urgente: 0, alta: 1, media: 2, baja: 3 }

export default function MyJobs() {
  const { data, loading, error, reload } = useLoad(listMyAssignments, [])
  const [filter, setFilter] = useState<'activos' | 'finalizados' | 'todos'>('activos')
  const [open, setOpen] = useState<MyAssignment | null>(null)

  const rows = useMemo(() => {
    const list = (data ?? []).filter((a) =>
      filter === 'todos' ? true : filter === 'finalizados' ? a.assignment_status === 'finalizado' : a.assignment_status !== 'finalizado')
    return [...list].sort((a, b) => PRIO_ORDER[a.item_priority] - PRIO_ORDER[b.item_priority] || +new Date(b.assigned_at) - +new Date(a.assigned_at))
  }, [data, filter])

  return (
    <>
      <PageHeader title="Mis trabajos" subtitle="Trabajos que te asignaron. Aquí anotas el avance, el resultado y los repuestos utilizados (solo descripción y cantidad)." />
      <div className="toolbar">
        {(['activos', 'finalizados', 'todos'] as const).map((f) => (
          <button key={f} className={`btn btn-sm ${filter === f ? 'btn-primary' : ''}`} onClick={() => setFilter(f)}>
            {f === 'activos' ? 'Pendientes' : f === 'finalizados' ? 'Finalizados' : 'Todos'}
          </button>
        ))}
      </div>
      {loading && !data ? <Spinner /> : error ? <ErrorBox text={error} onRetry={() => void reload()} /> : rows.length === 0 ? (
        <Empty text={filter === 'activos' ? 'No tienes trabajos pendientes. Cuando te asignen uno aparecerá aquí.' : 'No hay trabajos en esta lista.'} />
      ) : (
        <div className="job-grid">
          {rows.map((a) => (
            <article key={a.assignment_id} className={`job prio-${a.item_priority}`}>
              <div className="job-top">
                <strong>{orderLabel(a.order_number)}</strong>
                <Badge tone={ASSIGNMENT_STATUS[a.assignment_status].tone}>{ASSIGNMENT_STATUS[a.assignment_status].label}</Badge>
              </div>
              <div className="job-truck"><span className="plate">{a.plate}</span> {a.brand} {a.model}{a.truck_year ? ` · ${a.truck_year}` : ''}</div>
              <p className="job-desc">{a.item_description}</p>
              <div className="job-meta">
                {a.item_specialty && <span>{a.item_specialty}</span>}
                <Badge tone={PRIORITY_TONE[a.item_priority]}>Prioridad {PRIORITY_LABELS[a.item_priority].toLowerCase()}</Badge>
                <span>Asignado: {fmtDate(a.assigned_at)}</span>
                {a.item_estimated_date && <span>Fecha estimada: {fmtDate(a.item_estimated_date)}</span>}
              </div>
              <button className="btn btn-primary btn-sm" onClick={() => setOpen(a)}>Abrir trabajo</button>
            </article>
          ))}
        </div>
      )}
      {open && <JobModal job={open} onClose={() => setOpen(null)} onSaved={() => void reload()} />}
    </>
  )
}

function JobModal({ job, onClose, onSaved }: { job: MyAssignment; onClose: () => void; onSaved: () => void }) {
  const ui = useUI()
  const { profile } = useAuth()
  const [status, setStatus] = useState<AssignmentStatus>(job.assignment_status)
  const [notes, setNotes] = useState(job.technician_notes ?? '')
  const [result, setResult] = useState(job.result ?? '')
  const [busy, setBusy] = useState(false)
  const returned = job.assignment_status === 'rechazado'
  const options: AssignmentStatus[] = ['asignado', 'en_proceso', 'en_espera', 'finalizado']

  const save = async () => {
    if (status === 'finalizado' && !result.trim()) { ui.error('Para finalizar el trabajo registra el resultado de la reparación.'); return }
    if (status === 'finalizado' && status !== job.assignment_status) {
      if (!(await ui.confirm('¿Marcar tu parte del trabajo como finalizada?', { confirmLabel: 'Finalizar' }))) return
    }
    setBusy(true)
    try {
      await updateMyAssignment(job.assignment_id, { status, technician_notes: emptyToNull(notes), result: emptyToNull(result) })
      ui.success('Trabajo actualizado')
      onSaved()
      onClose()
    } catch (e) { ui.error(errMsg(e)); setBusy(false) }
  }

  return (
    <Modal title={`${orderLabel(job.order_number)} · ${job.plate}`} onClose={onClose} wide>
      {returned && <div className="error-box"><p>El jefe de taller devolvió este trabajo para corrección. Revisa las observaciones y vuelve a ponerlo en proceso.</p></div>}
      <Card title="Instrucciones del trabajo">
        <p className="pre">{job.item_description}</p>
        {job.item_notes && <p className="muted pre"><strong>Observaciones:</strong> {job.item_notes}</p>}
        <div className="job-meta">
          <span>{job.brand} {job.model}{job.truck_type ? ` · ${job.truck_type}` : ''}</span>
          {job.item_specialty && <span>{job.item_specialty}</span>}
          <Badge tone={PRIORITY_TONE[job.item_priority]}>Prioridad {PRIORITY_LABELS[job.item_priority].toLowerCase()}</Badge>
          <Badge tone={ITEM_STATUS[job.item_status].tone}>Trabajo: {ITEM_STATUS[job.item_status].label}</Badge>
          <span>Asignado: {fmtDateTime(job.assigned_at)}</span>
        </div>
      </Card>

      <Card title="Mi avance">
        <div className="form-grid">
          <Field label="Estado de mi asignación">
            <select className="input" value={status} onChange={(e) => setStatus(e.target.value as AssignmentStatus)}>
              {returned && <option value="rechazado" disabled>Devuelto para corrección</option>}
              {options.map((s) => <option key={s} value={s}>{ASSIGNMENT_STATUS[s].label}</option>)}
            </select>
          </Field>
          <Field label="Observaciones" wide><textarea className="input" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} /></Field>
          <Field label="Resultado de la reparación" wide hint="Obligatorio para finalizar."><textarea className="input" rows={3} value={result} onChange={(e) => setResult(e.target.value)} /></Field>
        </div>
        <div className="modal-actions">
          <button className="btn btn-primary" onClick={() => void save()} disabled={busy}>{busy ? 'Guardando…' : 'Guardar avance'}</button>
        </div>
      </Card>

      <Card title="Repuestos utilizados en este trabajo">
        <PartsPanel mode="mine" itemId={job.work_item_id} role={profile!.role} userId={profile!.id} />
      </Card>
      <Card title="Documentos del trabajo">
        <DocumentsPanel scope={{ itemId: job.work_item_id }} canUpload canDelete={false} />
      </Card>
    </Modal>
  )
}
