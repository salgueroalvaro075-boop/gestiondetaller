import { supabase, BUCKET } from '../lib/supabase'
import { check } from '../lib/errors'
import type { Attachment, DocType } from '../types'

export const MAX_FILE_BYTES = 20 * 1024 * 1024

export async function listAttachments(scope: { orderId?: string; itemId?: string } | 'all'): Promise<Attachment[]> {
  let q = supabase
    .from('attachments')
    .select('*, order:work_orders(order_number), uploader:profiles!uploaded_by(full_name)')
    .order('created_at', { ascending: false })
    .limit(500)
  if (scope !== 'all') {
    if (scope.itemId) q = q.eq('work_item_id', scope.itemId)
    else if (scope.orderId) q = q.eq('order_id', scope.orderId)
  }
  const { data, error } = await q
  check(error)
  return (data ?? []) as Attachment[]
}

function safeName(name: string): string {
  return name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-zA-Z0-9._-]+/g, '_').slice(-80)
}

export async function uploadAttachment(opts: {
  file: File
  docType: DocType
  description: string | null
  orderId?: string | null
  itemId?: string | null
}): Promise<void> {
  const { file, docType, description, orderId, itemId } = opts
  if (file.size > MAX_FILE_BYTES) throw new Error('El archivo supera el máximo de 20 MB.')
  const unique = crypto.randomUUID()
  const folder = itemId ? `items/${itemId}` : orderId ? `orders/${orderId}` : 'general'
  const path = `${folder}/${unique}-${safeName(file.name)}`

  const up = await supabase.storage.from(BUCKET).upload(path, file, {
    contentType: file.type || 'application/octet-stream',
    upsert: false,
  })
  check(up.error)

  const { error } = await supabase.from('attachments').insert({
    order_id: orderId ?? null,
    work_item_id: itemId ?? null,
    doc_type: docType,
    file_name: file.name,
    storage_path: path,
    mime_type: file.type || null,
    size_bytes: file.size,
    description,
  })
  if (error) {
    await supabase.storage.from(BUCKET).remove([path]) // puede fallar según el rol; no es crítico
    check(error)
  }
}

export async function openAttachment(a: Attachment): Promise<void> {
  const win = window.open('', '_blank')
  const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(a.storage_path, 120)
  if (error || !data) {
    win?.close()
    check(error ?? { message: 'No se pudo abrir el archivo' })
    return
  }
  if (win) win.location.href = data.signedUrl
  else window.location.href = data.signedUrl
}

export async function deleteAttachment(a: Attachment): Promise<void> {
  const { error: e1 } = await supabase.storage.from(BUCKET).remove([a.storage_path])
  check(e1)
  const { error } = await supabase.from('attachments').delete().eq('id', a.id)
  check(error)
}
