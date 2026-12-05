import { useRef, useState } from 'react'
import { Badge, Empty, ErrorBox, Field, Modal, Spinner } from './ui'
import { useLoad } from '../hooks/useLoad'
import { useUI } from '../hooks/useUI'
import { deleteAttachment, listAttachments, openAttachment, uploadAttachment } from '../services/documents'
import { DOC_TYPES } from '../lib/constants'
import { emptyToNull, fmtDate, fmtSize, orderLabel } from '../lib/format'
import { errMsg } from '../lib/errors'
import type { Attachment, DocType } from '../types'

interface Props {
  scope: { orderId?: string; itemId?: string } | 'all'
  canUpload: boolean
  canDelete: boolean
  defaultType?: DocType
}

export function DocumentsPanel({ scope, canUpload, canDelete, defaultType = 'tecnico' }: Props) {
  const ui = useUI()
  const { data, loading, error, reload } = useLoad(
    () => listAttachments(scope),
    [scope === 'all' ? 'all' : `${scope.orderId ?? ''}|${scope.itemId ?? ''}`],
  )
  const [showUpload, setShowUpload] = useState(false)

  const open = async (a: Attachment) => {
    try { await openAttachment(a) } catch (e) { ui.error(errMsg(e)) }
  }
  const remove = async (a: Attachment) => {
    if (!(await ui.confirm(`¿Eliminar el documento "${a.file_name}"? Esta acción no se puede deshacer.`, { danger: true, confirmLabel: 'Eliminar' }))) return
    try { await deleteAttachment(a); ui.success('Documento eliminado'); void reload() } catch (e) { ui.error(errMsg(e)) }
  }

  return (
    <div>
      {canUpload && (
        <div className="toolbar">
          <button className="btn btn-primary btn-sm" onClick={() => setShowUpload(true)}>Adjuntar documento</button>
        </div>
      )}
      {loading && !data ? <Spinner /> : error ? <ErrorBox text={error} onRetry={() => void reload()} /> : !data || data.length === 0 ? (
        <Empty text="No hay documentos adjuntos." />
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr><th>Archivo</th><th>Tipo</th>{scope === 'all' && <th>Orden</th>}<th>Tamaño</th><th>Fecha</th><th>Subido por</th><th /></tr>
            </thead>
            <tbody>
              {data.map((a) => (
                <tr key={a.id}>
                  <td>
                    <strong>{a.file_name}</strong>
                    {a.description && <div className="muted small">{a.description}</div>}
                  </td>
                  <td><Badge tone="blue">{DOC_TYPES[a.doc_type]}</Badge></td>
                  {scope === 'all' && <td>{a.order ? orderLabel(a.order.order_number) : 'General'}</td>}
                  <td>{fmtSize(a.size_bytes)}</td>
                  <td>{fmtDate(a.created_at)}</td>
                  <td>{a.uploader?.full_name ?? '—'}</td>
                  <td className="row-actions">
                    <button className="btn btn-sm" onClick={() => void open(a)}>Abrir</button>
                    {canDelete && <button className="btn btn-sm btn-danger-ghost" onClick={() => void remove(a)}>Eliminar</button>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {showUpload && (
        <UploadModal
          scope={scope}
          defaultType={defaultType}
          onClose={() => setShowUpload(false)}
          onDone={() => { setShowUpload(false); void reload() }}
        />
      )}
    </div>
  )
}

function UploadModal({ scope, defaultType, onClose, onDone }: { scope: Props['scope']; defaultType: DocType; onClose: () => void; onDone: () => void }) {
  const ui = useUI()
  const fileRef = useRef<HTMLInputElement>(null)
  const [docType, setDocType] = useState<DocType>(scope === 'all' ? 'manual' : defaultType)
  const [description, setDescription] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    const file = fileRef.current?.files?.[0]
    if (!file) { ui.error('Selecciona un archivo.'); return }
    setBusy(true)
    try {
      await uploadAttachment({
        file,
        docType,
        description: emptyToNull(description),
        orderId: scope === 'all' ? null : scope.orderId ?? null,
        itemId: scope === 'all' ? null : scope.itemId ?? null,
      })
      ui.success('Documento adjuntado')
      onDone()
    } catch (err) {
      ui.error(errMsg(err))
      setBusy(false)
    }
  }

  return (
    <Modal title="Adjuntar documento" onClose={onClose}>
      <form onSubmit={submit} className="form-grid">
        <Field label="Archivo (máximo 20 MB)" wide>
          <input ref={fileRef} className="input" type="file" required />
        </Field>
        <Field label="Tipo de documento">
          <select className="input" value={docType} onChange={(e) => setDocType(e.target.value as DocType)}>
            {Object.entries(DOC_TYPES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </Field>
        <Field label="Descripción (opcional)" wide>
          <input className="input" value={description} onChange={(e) => setDescription(e.target.value)} maxLength={200} />
        </Field>
        <div className="modal-actions field-wide">
          <button type="button" className="btn" onClick={onClose}>Cancelar</button>
          <button className="btn btn-primary" disabled={busy}>{busy ? 'Subiendo…' : 'Adjuntar'}</button>
        </div>
      </form>
    </Modal>
  )
}
